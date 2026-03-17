import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface QuizQuestion {
  question: string;
  type: "multiple-choice" | "short-answer";
  options?: string[];
  answer: string;
}

export interface SummaryResult {
  summary: string;
  quiz: QuizQuestion[];
}

export async function summarizeAndQuiz(text: string): Promise<SummaryResult> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Summarize the following text in a clear and concise way.
    Then generate 10 multiple-choice quiz questions based on the text.
    Each question must have exactly 4 options.
    
    Provide the correct answers for all questions.
    
    Text:
    ${text}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: "A clear and concise summary of the text.",
          },
          quiz: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                type: { 
                  type: Type.STRING,
                  enum: ["multiple-choice"]
                },
                options: { 
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Provide 4 options."
                },
                answer: { type: Type.STRING, description: "The correct answer (must match one of the options exactly)." }
              },
              required: ["question", "type", "options", "answer"]
            }
          }
        },
        required: ["summary", "quiz"]
      }
    }
  });

  const resultText = response.text;
  if (!resultText) {
    throw new Error("Failed to generate content from Gemini.");
  }

  return JSON.parse(resultText) as SummaryResult;
}
