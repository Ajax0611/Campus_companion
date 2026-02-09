/**
 * Study Tools - Quiz Generator - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function POST(request: NextRequest) {
    try {
        if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

        const user = await verifyAuth(request);
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { content, numQuestions = 5 } = await request.json();
        if (!content) return NextResponse.json({ error: 'Content required' }, { status: 400 });

        const prompt = `Create ${numQuestions} quiz questions from: ${content.slice(0, 2000)}\n\nReturn ONLY JSON: {"title":"Quiz","questions":[{"id":"q1","question":"Q?","type":"multiple_choice","options":["A","B","C","D"],"correctAnswer":"A","explanation":"Why","difficulty":"medium"}]}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.7, max_tokens: 2000 })
        });

        if (!response.ok) throw new Error('Groq API error');
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';
        const jsonMatch = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\{[\s\S]*\}/);
        const quiz = jsonMatch ? JSON.parse(jsonMatch[0]) : { title: 'Quiz', questions: [] };

        return NextResponse.json({ success: true, quiz });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
