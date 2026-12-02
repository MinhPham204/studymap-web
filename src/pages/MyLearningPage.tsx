import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader/PageHeader";
import { useAppSelector } from "../store/hooks";
import { MyLearningService } from "../service/my-learning.service";
import type { ClassLearningRoadmap, LearningRoadmap } from "../service/my-learning.service";
import MyLearningSavedItems from "./MyLearningSavedItems";
import "../features/learning/my-learning/my-learning.css";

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

  return <main className="my-learning ml-page">
    <PageHeader eyebrow="Learning workspace" title="My Learning" description="Continue personal and class roadmap learning, then review your saved items." />
    <section aria-label="Personal Learning"><h2>Personal Learning</h2>
      {roadmapsLoading ? <div role="status" aria-label="Loading personal roadmaps" className="ml-skeleton" />
        : roadmapsError ? <p role="alert">Could not load personal roadmaps. <button onClick={() => setRoadmapsRevision(value => value + 1)}>Try again</button></p>
          : learningRoadmaps.length === 0 ? <p>No personal learning roadmaps yet.</p>
            : <ul>{learningRoadmaps.map(item => <li key={item.id} className="ml-item">
              {item.available && item.imageUrl && <img src={item.imageUrl} alt={`${item.name ?? "Roadmap"} thumbnail`} className="h-12 w-12 rounded-lg object-cover" />}
              <div className="ml-item-content"><h3>{item.available ? item.name : "Unavailable roadmap"}</h3>
                {item.available && <>{item.categoryName && <p>{item.categoryName}</p>}
                  <p>{item.completedNodes} of {item.totalNodes} nodes completed · {item.totalNodes ? Math.floor(item.completedNodes * 100 / item.totalNodes) : 0}%</p></>}
              </div>
              {item.available && item.roadmapId ? <Link className="ml-primary" to={`/roadmap/${encodeURIComponent(item.roadmapId)}`}>Continue Learning</Link> : <span>Unavailable</span>}
            </li>)}</ul>}
    </section>
    <section aria-label="Class Roadmaps"><h2>Class Roadmaps</h2>
      {classRoadmapsLoading ? <div role="status" aria-label="Loading class roadmaps" className="ml-skeleton" />
        : classRoadmapsError ? <p role="alert">Could not load class roadmaps. <button onClick={() => setClassRoadmapsRevision(value => value + 1)}>Try again</button></p>
          : classRoadmaps.length === 0 ? <p>No class roadmaps assigned yet.</p>
            : <ul>{classRoadmaps.map(item => {
              const params = new URLSearchParams({ classId: item.classId, allocationId: item.allocationId });
              const progress = `${item.completedNodes} of ${item.totalNodes} nodes completed · ${item.totalNodes ? Math.floor(item.completedNodes * 100 / item.totalNodes) : 0}%`;
              return <li key={item.allocationId} className="ml-item">
                {item.imageUrl && <img src={item.imageUrl} alt={`${item.name} thumbnail`} className="h-12 w-12 rounded-lg object-cover" />}
                <div className="ml-item-content"><h3>{item.name}</h3><p>{item.className} · {item.started ? "Learning" : "Assigned"}</p><p>{progress}</p></div>
                <Link className="ml-primary" to={`/roadmap/${encodeURIComponent(item.roadmapId)}?${params.toString()}`}>{item.started ? "Continue Learning" : "Open Assigned Roadmap"}</Link>
              </li>;
            })}</ul>}
    </section>
    <MyLearningSavedItems />
  </main>;
}

export default function MyLearningPage() {
  const userId = useAppSelector(state => state.auth.user.profile?.uid);
  return <MyLearningBody key={userId ?? "anonymous"} />;
}
