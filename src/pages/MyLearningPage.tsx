import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaChalkboardTeacher, FaCompass, FaExclamationTriangle, FaGraduationCap, FaMapMarkedAlt } from "react-icons/fa";
import PageHeader from "../components/PageHeader/PageHeader";
import { useAppSelector } from "../store/hooks";
import { MyLearningService } from "../service/my-learning.service";
import type { ClassLearningRoadmap, LearningRoadmap } from "../service/my-learning.service";
import MyLearningSavedItems from "./MyLearningSavedItems";
import "../features/learning/my-learning/my-learning.css";

function getProgressPercent(completedNodes: number, totalNodes: number) {
  if (!totalNodes) return 0;
  return Math.min(100, Math.max(0, Math.floor((completedNodes * 100) / totalNodes)));
}

function MyLearningBody() {
  const [learningRoadmaps, setLearningRoadmaps] = useState<LearningRoadmap[]>([]);
  const [roadmapsLoading, setRoadmapsLoading] = useState(true);
  const [roadmapsError, setRoadmapsError] = useState(false);
  const [roadmapsRevision, setRoadmapsRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setRoadmapsLoading(true);
    setRoadmapsError(false);
    MyLearningService.getLearningRoadmaps()
      .then(response => {
        if (!response.result) throw new Error("Unavailable");
        if (active) setLearningRoadmaps(response.result);
      })
      .catch(() => { if (active) setRoadmapsError(true); })
      .finally(() => { if (active) setRoadmapsLoading(false); });
    return () => { active = false; };
  }, [roadmapsRevision]);

  const [classRoadmaps, setClassRoadmaps] = useState<ClassLearningRoadmap[]>([]);
  const [classRoadmapsLoading, setClassRoadmapsLoading] = useState(true);
  const [classRoadmapsError, setClassRoadmapsError] = useState(false);
  const [classRoadmapsRevision, setClassRoadmapsRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setClassRoadmapsLoading(true);
    setClassRoadmapsError(false);
    MyLearningService.getClassLearningRoadmaps()
      .then(response => {
        if (!response.result) throw new Error("Unavailable");
        if (active) setClassRoadmaps(response.result);
      })
      .catch(() => { if (active) setClassRoadmapsError(true); })
      .finally(() => { if (active) setClassRoadmapsLoading(false); });
    return () => { active = false; };
  }, [classRoadmapsRevision]);

  return (
    <main className="my-learning ml-page">
      <PageHeader
        eyebrow="Learning workspace"
        title="My Learning"
        description="Continue personal and class roadmap learning, then review your saved items."
      />

      <section aria-label="Personal Learning" className="ml-section">
        <div className="ml-section-header">
          <div className="ml-section-title-group">
            <span className="ml-section-icon" aria-hidden="true"><FaCompass /></span>
            <h2>Personal Learning</h2>
            {!roadmapsLoading && !roadmapsError && learningRoadmaps.length > 0 && (
              <span className="ml-count-badge">{learningRoadmaps.length}</span>
            )}
          </div>
        </div>

        {roadmapsLoading ? (
          <div role="status" aria-label="Loading personal roadmaps" className="ml-skeleton ml-skeleton-roadmap" />
        ) : roadmapsError ? (
          <div role="alert" className="ml-error-banner">
            <span className="ml-error-text">
              <FaExclamationTriangle aria-hidden="true" />
              Could not load personal roadmaps.
            </span>
            <button type="button" onClick={() => setRoadmapsRevision(value => value + 1)}>Try again</button>
          </div>
        ) : learningRoadmaps.length === 0 ? (
          <div className="ml-empty-compact">
            <p className="ml-muted">No personal learning roadmaps yet.</p>
          </div>
        ) : (
          <ul className="ml-roadmap-list">
            {learningRoadmaps.map(item => {
              const percent = getProgressPercent(item.completedNodes, item.totalNodes);
              const isCompleted = item.totalNodes > 0 && percent === 100;
              return (
                <li key={item.id} className={`ml-roadmap-card ${!item.available ? "ml-unavailable" : ""}`}>
                  <div className="ml-roadmap-thumb">
                    {item.available && item.imageUrl ? (
                      <img src={item.imageUrl} alt={`${item.name ?? "Roadmap"} thumbnail`} />
                    ) : (
                      <span className="ml-roadmap-thumb-fallback" aria-hidden="true">
                        <FaMapMarkedAlt />
                      </span>
                    )}
                  </div>

                  <div className="ml-roadmap-body">
                    <div className="ml-roadmap-title-row">
                      <h3>{item.available ? item.name : "Unavailable roadmap"}</h3>
                      {item.available && item.categoryName && (
                        <span className="ml-badge">{item.categoryName}</span>
                      )}
                      {!item.available && (
                        <span className="ml-badge ml-badge-muted">Unavailable</span>
                      )}
                    </div>

                    {item.available && (
                      <div className="ml-progress-block">
                        <div className="ml-progress-track" aria-hidden="true">
                          <div
                            className={`ml-progress-fill ${isCompleted ? "is-complete" : ""}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <p className="ml-progress-text">
                          {item.completedNodes} of {item.totalNodes} nodes completed · {percent}%
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="ml-roadmap-actions">
                    {item.available && item.roadmapId ? (
                      <Link className="ml-primary ml-roadmap-cta" to={`/roadmap/${encodeURIComponent(item.roadmapId)}`}>
                        <span>Continue Learning</span>
                        <FaArrowRight aria-hidden="true" className="ml-cta-arrow" />
                      </Link>
                    ) : (
                      <span className="ml-muted">Unavailable</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Class Roadmaps" className="ml-section">
        <div className="ml-section-header">
          <div className="ml-section-title-group">
            <span className="ml-section-icon" aria-hidden="true"><FaChalkboardTeacher /></span>
            <h2>Class Roadmaps</h2>
            {!classRoadmapsLoading && !classRoadmapsError && classRoadmaps.length > 0 && (
              <span className="ml-count-badge">{classRoadmaps.length}</span>
            )}
          </div>
        </div>

        {classRoadmapsLoading ? (
          <div role="status" aria-label="Loading class roadmaps" className="ml-skeleton ml-skeleton-roadmap" />
        ) : classRoadmapsError ? (
          <div role="alert" className="ml-error-banner">
            <span className="ml-error-text">
              <FaExclamationTriangle aria-hidden="true" />
              Could not load class roadmaps.
            </span>
            <button type="button" onClick={() => setClassRoadmapsRevision(value => value + 1)}>Try again</button>
          </div>
        ) : classRoadmaps.length === 0 ? (
          <div className="ml-empty-compact">
            <p className="ml-muted">No class roadmaps assigned yet.</p>
          </div>
        ) : (
          <ul className="ml-roadmap-list">
            {classRoadmaps.map(item => {
              const params = new URLSearchParams({ classId: item.classId, allocationId: item.allocationId });
              const percent = getProgressPercent(item.completedNodes, item.totalNodes);
              const isCompleted = item.totalNodes > 0 && percent === 100;
              const progress = `${item.completedNodes} of ${item.totalNodes} nodes completed · ${percent}%`;
              return (
                <li key={item.allocationId} className="ml-roadmap-card">
                  <div className="ml-roadmap-thumb">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={`${item.name} thumbnail`} />
                    ) : (
                      <span className="ml-roadmap-thumb-fallback" aria-hidden="true">
                        <FaGraduationCap />
                      </span>
                    )}
                  </div>

                  <div className="ml-roadmap-body">
                    <div className="ml-roadmap-title-row">
                      <h3>{item.name}</h3>
                      <span className={`ml-status-pill ${item.started ? "is-learning" : "is-assigned"}`}>
                        {item.started ? "Learning" : "Assigned"}
                      </span>
                    </div>

                    <p className="ml-roadmap-meta">
                      {item.className} · {item.started ? "Learning" : "Assigned"}
                    </p>

                    <div className="ml-progress-block">
                      <div className="ml-progress-track" aria-hidden="true">
                        <div
                          className={`ml-progress-fill ${isCompleted ? "is-complete" : ""}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="ml-progress-text">{progress}</p>
                    </div>
                  </div>

                  <div className="ml-roadmap-actions">
                    <Link className="ml-primary ml-roadmap-cta" to={`/roadmap/${encodeURIComponent(item.roadmapId)}?${params.toString()}`}>
                      <span>{item.started ? "Continue Learning" : "Open Assigned Roadmap"}</span>
                      <FaArrowRight aria-hidden="true" className="ml-cta-arrow" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="ml-saved-section">
        <MyLearningSavedItems />
      </div>
    </main>
  );
}

export default function MyLearningPage() {
  const userId = useAppSelector(state => state.auth.user.profile?.uid);
  return <MyLearningBody key={userId ?? "anonymous"} />;
}
