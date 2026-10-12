import React, { useEffect, useState } from "react";
import type { OptionResponse } from "../../../../types/dto/ai.dto";

export interface QuizQuestionProps {
  questionNumber: number;
  totalQuestions: number;
  progressPercent: number;
  questionText: string;
  options: OptionResponse[];
  onSetProgressPercent: (percent: number) => void;
  onNextQuestion: () => void;
  handleFinish: () => void;
}

const OPTION_LABELS = ["A", "B", "C", "D", "E"];

const MultiChoiceQuiz: React.FC<QuizQuestionProps> = ({
  questionNumber,
  totalQuestions,
  progressPercent,
  questionText,
  options,
  onSetProgressPercent,
  onNextQuestion,
  handleFinish,
}) => {
  const [optionChecked, setOptionChecked] = useState<number>(-1);
  const [isCorrectAnswer, setIsCorrectAnswer] = useState<boolean | null>(null);
  const [score, setScore] = useState<number>(0);
  const [showSummary, setShowSummary] = useState<boolean>(false);

  const handleOptionClick = (id: number) => {
    if (isCorrectAnswer !== null) return;
    setOptionChecked(id);
  };

  const onCheckAnswer = () => {
    if (isCorrectAnswer !== null) return;
    const selected = options.find((o) => o.id === optionChecked);
    if (selected?.correct) {
      setIsCorrectAnswer(true);
      setScore((s) => s + 1);
      onSetProgressPercent(progressPercent + 100 / totalQuestions);
    } else {
      setIsCorrectAnswer(false);
    }
    if (questionNumber === totalQuestions) {
      setShowSummary(true);
    }
  };

  useEffect(() => {
    setOptionChecked(-1);
    setIsCorrectAnswer(null);
    setShowSummary(false);
  }, [questionText, options]);

  const handleSkip = () => {
    if (questionNumber === totalQuestions) {
      setShowSummary(true);
      setIsCorrectAnswer(false);
      return;
    }
    onNextQuestion();
  };

  const handleNext = () => {
    if (questionNumber === totalQuestions) {
      setShowSummary(true);
      return;
    }
    onNextQuestion();
  };

  const scorePercent = Math.round((score / totalQuestions) * 100);

  return (
    <div className="min-h-screen bg-white p-6 sm:p-8 md:p-12 max-w-4xl mx-auto">
      {/* Progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-sm text-slate-500 mb-2">
          <span className="font-medium text-slate-700">
            Question {questionNumber} of {totalQuestions}
          </span>
          <span>{Math.round(progressPercent)}% complete</span>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {showSummary ? (
        <div className="text-center py-12">
          <p className="text-sm font-medium text-slate-500 uppercase tracking-widest mb-2">Results</p>
          <div className="inline-block p-8 rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="text-5xl font-bold text-slate-900 mb-1">
              {score}/{totalQuestions}
            </div>
            <div className="text-sm text-slate-500 mb-6">{scorePercent}% correct</div>

            <div className="w-full bg-slate-100 rounded-full h-2 mb-6">
              <div
                className={`h-2 rounded-full transition-all ${scorePercent >= 70 ? "bg-emerald-500" : "bg-red-500"}`}
                style={{ width: `${scorePercent}%` }}
              />
            </div>

            <div className="flex justify-center gap-3">
              <button
                onClick={handleFinish}
                className="px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Finish
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 mb-8 leading-snug">
            {questionText}
          </h1>

          <div className="space-y-3 mb-10">
            {options.map((option, index) => {
              const label = OPTION_LABELS[index] ?? String(index + 1);
              const isSelected = optionChecked === option.id;
              const isChecked = isCorrectAnswer !== null && isSelected;

              let optionStyle = "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50";
              if (isSelected && isCorrectAnswer === null) {
                optionStyle = "border-blue-600 bg-blue-50 text-slate-900";
              } else if (isChecked && isCorrectAnswer === true) {
                optionStyle = "border-emerald-500 bg-emerald-50 text-emerald-900";
              } else if (isChecked && isCorrectAnswer === false) {
                optionStyle = "border-red-400 bg-red-50 text-red-900";
              }

              let labelStyle = "bg-slate-100 text-slate-500";
              if (isSelected && isCorrectAnswer === null) {
                labelStyle = "bg-blue-600 text-white";
              } else if (isChecked && isCorrectAnswer === true) {
                labelStyle = "bg-emerald-500 text-white";
              } else if (isChecked && isCorrectAnswer === false) {
                labelStyle = "bg-red-400 text-white";
              }

              return (
                <button
                  key={option.id}
                  className={`w-full flex items-center gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors cursor-pointer disabled:cursor-default ${optionStyle}`}
                  onClick={() => handleOptionClick(option.id)}
                  disabled={isCorrectAnswer !== null}
                >
                  <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-xs font-bold ${labelStyle}`}>
                    {label}
                  </span>
                  <span className="text-sm">{option.text}</span>
                </button>
              );
            })}
          </div>

          {isCorrectAnswer !== null && (
            <div className={`mb-6 rounded-lg border px-4 py-3 text-sm font-medium ${
              isCorrectAnswer
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}>
              {isCorrectAnswer ? "Correct!" : "Incorrect. Keep going."}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleSkip}
              disabled={isCorrectAnswer !== null && questionNumber !== totalQuestions}
              className="px-5 py-2.5 text-sm font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Skip
            </button>

            {isCorrectAnswer !== null ? (
              <button
                onClick={handleNext}
                className="px-6 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                {questionNumber === totalQuestions ? "See results" : "Next"}
              </button>
            ) : (
              <button
                disabled={optionChecked === -1}
                onClick={onCheckAnswer}
                className="px-6 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Check answer
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default MultiChoiceQuiz;
