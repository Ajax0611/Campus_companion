/**
 * Interview Coach API - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { checkAndDeductCredits } from '@/lib/firebase-admin';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

async function callGroq(prompt: string): Promise<string> {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.7, max_tokens: 1500 })
    });
    if (!response.ok) throw new Error('Groq API error');
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim() || '';
}

export async function POST(request: NextRequest) {
    if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

    try {
        const user = await verifyAuth(request);
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const creditResult = await checkAndDeductCredits(user.uid);
        if (!creditResult.allowed) return NextResponse.json({ error: 'Daily limit reached' }, { status: 403 });

        const { action, role, type, difficulty, answer } = await request.json();

        if (action === 'start') {
            const prompt = `Generate a ${difficulty} ${type} interview question for a ${role} position. Return ONLY JSON: {"id":"q1","question":"Question","type":"${type}","topic":"Topic"}`;
            try {
                return NextResponse.json({ success: true, sessionId: Date.now().toString(), firstQuestion: JSON.parse(await callGroq(prompt)) });
            } catch {
                return NextResponse.json({ success: true, sessionId: Date.now().toString(), firstQuestion: { id: "q1", question: "Tell me about yourself.", type, topic: "Introduction" } });
            }
        }

        if (action === 'submit') {
            const prompt = `Evaluate: "${answer}". Return ONLY JSON: {"score":80,"overallFeedback":"Summary","strengths":["s1"],"improvements":["i1"],"modelAnswer":"Example"}`;
            try {
                return NextResponse.json({ success: true, feedback: JSON.parse(await callGroq(prompt)), isComplete: true });
            } catch {
                return NextResponse.json({ success: true, feedback: { score: 70, overallFeedback: "Good effort!", strengths: ["Clear"], improvements: ["Add examples"], modelAnswer: "Use STAR method." }, isComplete: true });
            }
        }

        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
