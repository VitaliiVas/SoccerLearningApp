import type { Lesson } from "@/types/lesson";

export interface Me {
  id: number;
  clerk_id: string;
  is_admin: boolean;
}

export interface LessonAdminSummary extends Lesson {
  question_count: number;
}

export interface LessonInput {
  title: string;
  description: string;
  content: string;
  xp_reward: number;
}

export interface AnswerOptionAdmin {
  id: number;
  text: string;
  is_correct: boolean;
}

export interface QuestionAdmin {
  id: number;
  lesson_id: number;
  prompt: string;
  position: number;
  options: AnswerOptionAdmin[];
}

export interface AnswerOptionInput {
  text: string;
  is_correct: boolean;
}

export interface QuestionInput {
  prompt: string;
  options: AnswerOptionInput[];
}

// Limits mirror backend/app/schemas so the form stops bad input before the API does.
export const LIMITS = {
  title: 255,
  description: 1024,
  content: 4096,
  prompt: 1024,
  optionText: 512,
} as const;
