import { describe, expect, it } from "vitest";
import { arithmeticQuestions, calculusQuestions, gradeQuiz } from "./quiz";

it.each([
  ["addition", "+", (a, b) => a + b],
  ["subtraction", "−", (a, b) => a - b],
  ["multiplication", "×", (a, b) => a * b],
  ["division", "÷", (a, b) => a / b],
])("generates ten correctly graded offline %s questions", (operation, symbol, compute) => {
  const questions = arithmeticQuestions(operation);
  expect(questions).toHaveLength(10);
  for (const { question, rightAnswer, answerChoices } of questions) {
    const [, a, operator, b] = question.match(/^What is (\d+) (\S) (\d+)\?$/);
    expect(operator).toBe(symbol);
    expect(rightAnswer).toBe(compute(Number(a), Number(b)));
    expect(Number.isInteger(rightAnswer)).toBe(true);
    expect(new Set(answerChoices).size).toBe(4);
    expect(answerChoices).toContain(rightAnswer);
  }
});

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
