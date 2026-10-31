import { createRoot } from "react-dom/client";
import KnowledgeCheckDemo from "./KnowledgeCheckDemo";
import "../../../../index.css";
if (!import.meta.env.DEV) throw new Error("B1 fixture is development-only");
createRoot(document.getElementById("root")!).render(<KnowledgeCheckDemo />);
