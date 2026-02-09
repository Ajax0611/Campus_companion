/**
 * AI Chat API - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { updateUserStats, checkAndDeductCredits } from '@/lib/firebase-admin';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function POST(request: NextRequest) {
    try {
        if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

        const user = await verifyAuth(request);
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const creditResult = await checkAndDeductCredits(user.uid);
        if (!creditResult.allowed) return NextResponse.json({ error: 'Daily limit reached' }, { status: 403 });

        const { message, conversationHistory, userProfile } = await request.json();
        if (!message) return NextResponse.json({ error: 'Message required' }, { status: 400 });

        let systemPrompt = `You are an intelligent, friendly AI Learning Assistant for college students. Be helpful and encouraging.`;
        if (userProfile?.name) systemPrompt += ` Student: ${userProfile.name}.`;
        if (userProfile?.major) systemPrompt += ` Major: ${userProfile.major}.`;

        const messages = [
            { role: 'system', content: systemPrompt },
            ...(conversationHistory ? [{ role: 'assistant', content: conversationHistory }] : []),
            { role: 'user', content: message }
        ];

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${GROQ_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                messages,
                temperature: 0.7,
                max_tokens: 1000
            })
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || 'Groq API error');
        }

        const data = await response.json();
        const responseText = data.choices?.[0]?.message?.content || 'No response';

        updateUserStats(user.uid, 5).catch(console.error);

        // Return as SSE format for compatibility
        const sseData = `data: ${JSON.stringify({ choices: [{ delta: { content: responseText } }] })}\n\ndata: [DONE]\n\n`;
        return new Response(sseData, {
            headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }
        });

    } catch (error: any) {
        console.error('Chat error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET() {
    return NextResponse.json({ status: 'AI Chat online', provider: 'Groq (Llama 3.3 70B)' });
}
