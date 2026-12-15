import { describe, expect, it } from "vitest";
import { calculusQuestions, gradeQuiz } from "./quiz";

describe("calculus quizzes", () => {
  it("provides the expected derivative and definite integral answers, each among distinct choices", () => {
    const questions = calculusQuestions();
    expect(questions.map(({ rightAnswer }) => rightAnswer)).toEqual([12, 4, 18, 6, 24, 8, 30, 10, 36, 12]);
    for (const { rightAnswer, answerChoices } of questions) {
      expect(new Set(answerChoices).size).toBe(4);
      expect(answerChoices).toContain(rightAnswer);
    }
  });

  it("counts correct selections, but not wrong or skipped questions", () => {
    expect(gradeQuiz(calculusQuestions(), { 0: 12, 1: 2, 2: 18 })).toBe(2);
    expect(gradeQuiz([{ rightAnswer: 0 }], {})).toBe(0);
    expect(gradeQuiz([{ rightAnswer: 0 }], { 0: 0 })).toBe(1);
  });
});
