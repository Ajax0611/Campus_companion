/**
 * Study Tools - Summarizer - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { updateUserStats } from '@/lib/firebase-admin';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function POST(request: NextRequest) {
    try {
        if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

        const user = await verifyAuth(request);
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { content, title } = await request.json();
        if (!content) return NextResponse.json({ error: 'Content required' }, { status: 400 });

        const prompt = `Summarize: ${title || ''}\n${content}\n\nReturn ONLY JSON: {"title":"Title","brief":"Summary","detailed":"Full","keyPoints":["p1"],"concepts":[{"term":"T","definition":"D","importance":"I"}]}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.7, max_tokens: 2000 })
        });

        if (!response.ok) throw new Error('Groq API error');
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';
        const jsonMatch = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\{[\s\S]*\}/);
        const summary = jsonMatch ? JSON.parse(jsonMatch[0]) : { title: title || 'Summary', brief: text.slice(0, 200), detailed: text, keyPoints: [], concepts: [] };

        await updateUserStats(user.uid, 20);
        return NextResponse.json({ success: true, summary });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
