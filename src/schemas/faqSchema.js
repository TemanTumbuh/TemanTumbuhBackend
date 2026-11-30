import { z } from "zod";

const questionSchema = z.string().trim().min(3).max(300);
const answerSchema = z.string().trim().min(3).max(5000);

// ---- :id pada /api/v1/faqs/:id ----
const faqIdParamSchema = z.object({
    id: z.string().uuid(),
});

// ---- POST /api/v1/faqs ----
const createFaqSchema = z.object({
    question: questionSchema,
    answer: answerSchema,
});

// ---- PATCH /api/v1/faqs/:id ----
const updateFaqSchema = z
    .object({
        question: questionSchema,
        answer: answerSchema,
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided",
    });

export { faqIdParamSchema, createFaqSchema, updateFaqSchema };