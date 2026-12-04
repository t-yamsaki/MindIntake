import { useState } from "react";
import {
  CORRECTABLE_CATEGORIES,
  createClassificationFeedback,
  formatConfidence,
  formatReasonCode,
  normalizeCorrectedCategories
} from "../core/feedback/classificationFeedback";
import { CATEGORY_LABELS } from "../core/reporting/displayLabels";
import { saveClassificationFeedback } from "../core/storage/repositories";
import type { ClassificationResult, IntakeCategory } from "../shared/types";

type CategoryCorrectionProps = {
  classification?: ClassificationResult;
  title: string;
};

const toggleCategory = (
  current: IntakeCategory[],
  category: IntakeCategory
): IntakeCategory[] => {
  if (category === "neutral") {
    return ["neutral"];
  }

  const withoutNeutral = current.filter((item) => item !== "neutral");

  if (withoutNeutral.includes(category)) {
    return normalizeCorrectedCategories(withoutNeutral.filter((item) => item !== category));
  }

  return normalizeCorrectedCategories([...withoutNeutral, category]);
};

export const CategoryCorrection = ({ classification, title }: CategoryCorrectionProps) => {
  const [selected, setSelected] = useState<IntakeCategory[]>(
    classification?.categories ?? ["neutral"]
  );
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");

  if (!classification) {
    return (
      <section className="category-correction">
        <h2>{title}</h2>
        <p className="muted">修正できる分類がまだありません。</p>
      </section>
    );
  }

  const saveCorrection = async (): Promise<void> => {
    try {
      await saveClassificationFeedback(
        createClassificationFeedback(classification, selected, new Date().toISOString())
      );
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section className="category-correction">
      <h2>{title}</h2>
      <p className="muted">
        現在の分類: {classification.categories.map((category) => CATEGORY_LABELS[category]).join(" / ")}
      </p>
      <details className="classification-details">
        <summary>分類根拠を確認</summary>
        <dl>
          <div>
            <dt>Classifier</dt>
            <dd>{classification.classifierVersion}</dd>
          </div>
          <div>
            <dt>Confidence</dt>
            <dd>{formatConfidence(classification.confidence)}</dd>
          </div>
          <div>
            <dt>Session</dt>
            <dd>{classification.sessionId}</dd>
          </div>
          <div>
            <dt>Reason codes</dt>
            <dd>
              {classification.reasonCodes.length > 0 ? (
                <ul className="reason-code-list">
                  {classification.reasonCodes.map((reasonCode) => (
                    <li key={reasonCode}>
                      <span>{formatReasonCode(reasonCode)}</span>
                      <code>{reasonCode}</code>
                    </li>
                  ))}
                </ul>
              ) : (
                "なし"
              )}
            </dd>
          </div>
        </dl>
      </details>
      <div className="category-choice-list" role="group" aria-label="Corrected categories">
        {CORRECTABLE_CATEGORIES.map((category) => (
          <label key={category}>
            <input
              type="checkbox"
              checked={selected.includes(category)}
              onChange={() => {
                setSelected((current) => toggleCategory(current, category));
                setStatus("idle");
              }}
            />
            <span>{CATEGORY_LABELS[category]}</span>
          </label>
        ))}
      </div>
      <button type="button" onClick={() => void saveCorrection()}>
        修正を保存
      </button>
      {status === "saved" ? <p className="notice-text">修正を保存しました。</p> : null}
      {status === "error" ? <p className="error-text">修正を保存できませんでした。</p> : null}
    </section>
  );
};
