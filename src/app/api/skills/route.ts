/**
 * Skills Recommender API - Groq Only
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';

const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function POST(request: NextRequest) {
  try {
    if (!GROQ_API_KEY) return NextResponse.json({ error: 'Missing GROQ_API_KEY' }, { status: 500 });

    const user = await verifyAuth(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { interests, careerGoal, currentSkills, grade } = await request.json();

    const prompt = `You are a career counselor. Create a DETAILED and COMPREHENSIVE skill roadmap for a ${grade} student pursuing: ${careerGoal}

Their interests: ${interests.join(', ')}
Current skills: ${currentSkills.join(', ') || 'Beginner - starting fresh'}

Generate an elaborate, actionable roadmap. For each skill and phase, provide DETAILED explanations (2-3 sentences minimum).

Return ONLY valid JSON with this EXACT structure:
{
  "summary": "A comprehensive 3-4 sentence overview explaining the learning journey, key milestones, and expected outcomes",
  "timeline": "Realistic timeframe like 6-12 months",
  "phases": [
    {
      "name": "Phase 1: Foundation Building",
      "duration": "2-3 months",
      "description": "Detailed 2-3 sentence description of what this phase accomplishes and why it's important",
      "skills": [
        {
          "name": "Skill Name",
          "priority": "essential",
          "reason": "Detailed 2-3 sentence explanation of why this skill matters and how it connects to the career goal",
          "progress": 15
        }
      ],
      "milestone": "Specific, measurable achievement that marks completion of this phase"
    },
    {
      "name": "Phase 2: Skill Development", 
      "duration": "3-4 months",
      "description": "Detailed description of intermediate learning goals",
      "skills": [{"name": "Skill", "priority": "important", "reason": "Why this matters", "progress": 10}],
      "milestone": "What you'll achieve"
    },
    {
      "name": "Phase 3: Advanced Application",
      "duration": "2-3 months", 
      "description": "How to apply skills in real projects",
      "skills": [{"name": "Skill", "priority": "recommended", "reason": "Career advancement", "progress": 5}],
      "milestone": "Portfolio-ready projects"
    }
  ],
  "courses": [
    {
      "title": "Specific Course Name",
      "platform": "Coursera/Udemy/YouTube/etc",
      "reason": "Detailed explanation of what you'll learn and why this course is recommended",
      "duration": "X weeks",
      "difficulty": "Beginner/Intermediate/Advanced"
    }
  ],
  "projects": [
    {
      "title": "Specific Project Name",
      "description": "Detailed 2-3 sentence description of what to build, features to include, and learning outcomes",
      "skills": ["skill1", "skill2"],
      "difficulty": "beginner/intermediate/advanced",
      "estimatedTime": "2-4 weeks"
    }
  ]
}

IMPORTANT: 
- Set progress values between 5-20 (never 0) representing starting knowledge
- Provide detailed, actionable descriptions (minimum 2 sentences each)
- Include at least 3 phases, 4 courses, and 3 projects
- Make it specific to their career goal: ${careerGoal}`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.7, max_tokens: 4000 })
    });

    if (!response.ok) throw new Error('Groq API error');
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';
    const jsonMatch = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\{[\s\S]*\}/);
    const roadmap = jsonMatch ? JSON.parse(jsonMatch[0]) : { summary: 'Roadmap', timeline: '6 months', phases: [], courses: [], projects: [] };

    return NextResponse.json({ success: true, roadmap });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
