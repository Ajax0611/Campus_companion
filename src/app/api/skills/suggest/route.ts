/**
 * Skills Suggestion API - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function POST(request: NextRequest) {
    try {
        if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

        const user = await verifyAuth(request);
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { careerGoal } = await request.json();
        if (!careerGoal || careerGoal.length < 3) return NextResponse.json({ error: 'Career goal required' }, { status: 400 });

        const prompt = `For "${careerGoal}", suggest interests and skills. Return ONLY JSON: {"interests":["i1","i2","i3","i4","i5","i6"],"skills":["s1","s2","s3","s4","s5","s6"]}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.7, max_tokens: 500 })
        });

        if (!response.ok) throw new Error('Groq API error');
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';
        const suggestions = JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());

        return NextResponse.json({ suggestions });
    } catch {
        return NextResponse.json({ suggestions: { interests: ['Technology', 'Innovation'], skills: ['Communication', 'Teamwork'] } });
    }
}
