import type {
  EdgeResponse,
  NodeResponse,
  RoadmapResponse,
  RoadmapCategory,
} from "../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../types/dto/user.dto";
import { CustomeNodeTypes } from "../constants/roadmap-config";

/**
 * Mock categories for Community Page
 */
export const MOCK_CATEGORIES: RoadmapCategory[] = [
  {
    id: "cat-programming",
    name: "Programming",
    description: "Programming languages and concepts",
  },
  {
    id: "cat-web-dev",
    name: "Web Development",
    description: "Frontend, Backend, and Full-stack development",
  },
  {
    id: "cat-data-science",
    name: "Data Science",
    description: "Machine Learning, AI, and Data Analysis",
  },
  {
    id: "cat-devops",
    name: "DevOps",
    description: "CI/CD, Containers, and Cloud Infrastructure",
  },
  {
    id: "cat-mobile",
    name: "Mobile Development",
    description: "iOS, Android, and Cross-platform apps",
  },
  {
    id: "cat-language",
    name: "Language Learning",
    description: "Foreign languages and communication skills",
  },
];

export const MOCK_COMMUNITY_OWNERS: UserEmailResponse[] = [
  { userId: "user-001", email: "linh.nguyen@memap.dev", name: "Linh Nguyen", avatar: "/images/avatar.jpg" },
  { userId: "user-002", email: "minh.tran@memap.dev", name: "Minh Tran", avatar: "/images/avatar.jpg" },
  { userId: "user-003", email: "bao.le@memap.dev", name: "Bao Le", avatar: "/images/avatar.jpg" },
  { userId: "user-004", email: "khanh.phan@memap.dev", name: "Khanh Phan", avatar: "/images/avatar.jpg" },
  { userId: "user-005", email: "thu.vo@memap.dev", name: "Thu Vo", avatar: "/images/avatar.jpg" },
  { userId: "user-006", email: "huy.do@memap.dev", name: "Huy Do", avatar: "/images/avatar.jpg" },
  { userId: "user-007", email: "an.bui@memap.dev", name: "An Bui", avatar: "/images/avatar.jpg" },
  { userId: "user-008", email: "quynh.ho@memap.dev", name: "Quynh Ho", avatar: "/images/avatar.jpg" },
  { userId: "user-009", email: "duc.pham@memap.dev", name: "Duc Pham", avatar: "/images/avatar.jpg" },
  { userId: "user-010", email: "ha.ngo@memap.dev", name: "Ha Ngo", avatar: "/images/avatar.jpg" },
  { userId: "user-011", email: "tai.truong@memap.dev", name: "Tai Truong", avatar: "/images/avatar.jpg" },
  { userId: "user-012", email: "mai.dang@memap.dev", name: "Mai Dang", avatar: "/images/avatar.jpg" },
  { userId: "user-013", email: "vy.huynh@memap.dev", name: "Vy Huynh", avatar: "/images/avatar.jpg" },
  { userId: "user-014", email: "phuc.lam@memap.dev", name: "Phuc Lam", avatar: "/images/avatar.jpg" },
  { userId: "user-015", email: "ngoc.vu@memap.dev", name: "Ngoc Vu", avatar: "/images/avatar.jpg" },
];

export const MOCK_COMMUNITY_OWNERS_BY_ID = Object.fromEntries(
  MOCK_COMMUNITY_OWNERS.map((owner) => [owner.userId, owner] as const),
);

/**
 * Mock data for Community Page - Public Roadmaps organized by category
 * Used for development and testing when API is not available
 */
export const MOCK_COMMUNITY_ROADMAPS: RoadmapResponse[] = [
  // Programming Category
  {
    id: "roadmap-001",
    name: "React.js - Beginner Roadmap",
    description:
      "A React.js learning roadmap focused on beginner fundamentals, from prerequisites and environment setup to JSX, components, basic hooks, routing, and state sharing with Context.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[0],
    ownerId: "user-001",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 128,
    starred: true,
  },
  {
    id: "roadmap-002",
    name: "Python for Beginners",
    description:
      "A Python roadmap from fundamentals to advanced topics, including syntax, functions, object-oriented programming, and popular libraries such as NumPy and Pandas.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[0],
    ownerId: "user-002",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 96,
    starred: false,
  },
  {
    id: "roadmap-003",
    name: "Java Core - Object-Oriented Programming",
    description:
      "A comprehensive Java learning roadmap from basics to advanced concepts, including OOP, Collections, multithreading, and popular frameworks.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[0],
    ownerId: "user-003",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 74,
    starred: false,
  },

  // Web Development Category
  {
    id: "roadmap-004",
    name: "Full-Stack Web Development",
    description:
      "A complete roadmap to become a full-stack developer, covering HTML, CSS, JavaScript, Node.js, React, and databases.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[1],
    ownerId: "user-004",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 142,
    starred: true,
  },
  {
    id: "roadmap-005",
    name: "Frontend Developer Roadmap",
    description:
      "A roadmap to become a professional frontend developer with HTML, CSS, JavaScript, React/Vue/Angular, and modern build tooling.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[1],
    ownerId: "user-005",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 117,
    starred: true,
  },
  {
    id: "roadmap-006",
    name: "Node.js Backend Development",
    description:
      "A Node.js roadmap for building backend APIs with Express, MongoDB, PostgreSQL, authentication, and deployment.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[1],
    ownerId: "user-006",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 88,
    starred: false,
  },

  // Data Science Category
  {
    id: "roadmap-007",
    name: "Machine Learning Fundamentals",
    description:
      "An introduction to machine learning, including core algorithms, data processing, and practical applications with Python and scikit-learn.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[2],
    ownerId: "user-007",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 91,
    starred: false,
  },
  {
    id: "roadmap-008",
    name: "Data Analysis with Python",
    description:
      "A data analysis roadmap from beginner to advanced level, covering Pandas, NumPy, Matplotlib, and data visualization techniques.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[2],
    ownerId: "user-008",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 103,
    starred: true,
  },
  {
    id: "roadmap-009",
    name: "Deep Learning and Neural Networks",
    description:
      "A deep learning roadmap with TensorFlow and PyTorch, including CNNs, RNNs, Transformers, and modern AI models.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[2],
    ownerId: "user-009",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 159,
    starred: false,
  },

  // DevOps Category
  {
    id: "roadmap-010",
    name: "Docker & Kubernetes for Beginners",
    description:
      "A step-by-step guide to using Docker for packaging applications and Kubernetes for deploying and managing containers in production.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[3],
    ownerId: "user-010",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 66,
    starred: false,
  },
  {
    id: "roadmap-011",
    name: "CI/CD with GitHub Actions",
    description:
      "A roadmap for learning CI/CD pipelines with GitHub Actions to automate application build, test, and deployment.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[3],
    ownerId: "user-011",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 57,
    starred: false,
  },

  // Mobile Development Category
  {
    id: "roadmap-012",
    name: "Flutter - Cross-platform Mobile App",
    description:
      "A Flutter roadmap for cross-platform mobile development, covering Dart, widgets, state management, and Firebase.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[4],
    ownerId: "user-012",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 121,
    starred: true,
  },
  {
    id: "roadmap-013",
    name: "iOS Development with Swift",
    description:
      "An iOS development roadmap from fundamentals to advanced topics, including Swift, UIKit, SwiftUI, and App Store deployment.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[4],
    ownerId: "user-013",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 84,
    starred: false,
  },

  // Language Learning Category
  {
    id: "roadmap-014",
    name: "Workplace English Communication",
    description:
      "An English communication roadmap for working professionals, focused on vocabulary, grammar, and speaking skills in workplace settings.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[5],
    ownerId: "user-014",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 49,
    starred: true,
  },
  {
    id: "roadmap-015",
    name: "Japanese N5 - Beginner",
    description:
      "A beginner Japanese roadmap covering Hiragana, Katakana, basic Kanji, and common conversational sentence patterns.",
    nodes: [],
    edges: [],
    scope: "PUBLIC",
    category: MOCK_CATEGORIES[5],
    ownerId: "user-015",
    permission: "VIEW",
    imageUrl: "/images/mock-roadmap-image.jpg",
    totalStar: 77,
    starred: false,
  },
];

const buildTopicNode = (
  roadmapId: string,
  suffix: string,
  label: string,
  x: number,
  y: number,
  trackingStatus: NodeResponse["trackingStatus"] = "PENDING",
): NodeResponse => ({
  nodeId: `${roadmapId}-${suffix}`,
  label,
  content: "",
  trackingStatus,
  nodeType: "TOPIC_NODE",
  style: {
    position: { x, y },
    measured: { width: 184, height: 44 },
    type: CustomeNodeTypes.RECTANGLE_TOPIC,
    decoration: {},
    zIndex: 0,
  },
});

const buildParagraphNode = (
  roadmapId: string,
  suffix: string,
  label: string,
  content: string,
  x: number,
  y: number,
): NodeResponse => ({
  nodeId: `${roadmapId}-${suffix}`,
  label,
  content,
  trackingStatus: "PENDING",
  nodeType: "PARAGRAPH_NODE",
  style: {
    position: { x, y },
    measured: { width: 260, height: 96 },
    type: CustomeNodeTypes.PARAGRAPH,
    decoration: {},
    zIndex: 0,
  },
});

const buildEdge = (
  roadmapId: string,
  source: string,
  target: string,
): EdgeResponse => ({
  edgeId: `${roadmapId}-${source}-${target}`,
  source: `${roadmapId}-${source}`,
  target: `${roadmapId}-${target}`,
  style: {
    sourceHandle: null,
    targetHandle: null,
    type: "straight",
    animated: false,
    decoration: {},
    markerEnd: undefined,
    markerStart: undefined,
  },
});

type MockRoadmapDetailSeed = {
  intro: string;
  steps: Array<{
    key: string;
    label: string;
    trackingStatus?: NodeResponse["trackingStatus"];
  }>;
};

const MOCK_ROADMAP_DETAIL_SEEDS: Record<string, MockRoadmapDetailSeed> = {
  "roadmap-001": {
    intro:
      "Start with web fundamentals, then move into components, state, hooks, and building a complete React application.",
    steps: [
      { key: "html-css", label: "HTML, CSS, JavaScript basics", trackingStatus: "DONE" },
      { key: "jsx", label: "JSX and component thinking", trackingStatus: "IN_PROGRESS" },
      { key: "state", label: "Props, state and events" },
      { key: "hooks", label: "Hooks: useState, useEffect, useMemo" },
      { key: "router", label: "Routing and data fetching" },
    ],
  },
  "roadmap-004": {
    intro:
      "A balanced full-stack roadmap covering frontend, backend, databases, and real product deployment.",
    steps: [
      { key: "frontend", label: "Frontend foundation", trackingStatus: "DONE" },
      { key: "api", label: "REST API and authentication", trackingStatus: "IN_PROGRESS" },
      { key: "db", label: "Database design and ORM" },
      { key: "testing", label: "Testing and debugging" },
      { key: "deploy", label: "Deploy and monitor production" },
    ],
  },
  "roadmap-010": {
    intro:
      "Move from containerization to orchestration, then build CI/CD pipelines and deploy real workloads.",
    steps: [
      { key: "docker", label: "Docker images and volumes", trackingStatus: "DONE" },
      { key: "compose", label: "Docker Compose workflow", trackingStatus: "DONE" },
      { key: "k8s", label: "Kubernetes objects and pods", trackingStatus: "IN_PROGRESS" },
      { key: "helm", label: "Helm and environment config" },
      { key: "ops", label: "Observability and scaling" },
    ],
  },
};

const buildMockRoadmapDetail = (
  roadmap: RoadmapResponse,
  seed?: MockRoadmapDetailSeed,
): RoadmapResponse => {
  const fallbackSeed: MockRoadmapDetailSeed = seed ?? {
    intro: `A community roadmap for ${roadmap.name}, broken into clear learning stages so you can get started faster.`,
    steps: [
      { key: "foundation", label: "Foundation", trackingStatus: "DONE" },
      { key: "core", label: "Core concepts", trackingStatus: "IN_PROGRESS" },
      { key: "practice", label: "Guided practice" },
      { key: "project", label: "Build a project" },
      { key: "advanced", label: "Advanced topics" },
    ],
  };

  const topicNodes = fallbackSeed.steps.map((step, index) =>
    buildTopicNode(
      roadmap.id,
      step.key,
      step.label,
      140 + index * 220,
      180 + (index % 2) * 110,
      step.trackingStatus ?? "PENDING",
    ),
  );

  const introNode = buildParagraphNode(
    roadmap.id,
    "intro",
    "Overview",
    fallbackSeed.intro,
    120,
    40,
  );

  return {
    ...roadmap,
    description:
      roadmap.description ??
      `${roadmap.name} roadmap prepared for community preview.`,
    nodes: [introNode, ...topicNodes],
    edges: fallbackSeed.steps.slice(0, -1).map((step, index) =>
      buildEdge(
        roadmap.id,
        step.key,
        fallbackSeed.steps[index + 1].key,
      ),
    ),
  };
};

export const MOCK_COMMUNITY_ROADMAP_DETAILS_BY_ID = Object.fromEntries(
  MOCK_COMMUNITY_ROADMAPS.map((roadmap) => [
    roadmap.id,
    buildMockRoadmapDetail(roadmap, MOCK_ROADMAP_DETAIL_SEEDS[roadmap.id]),
  ] as const),
);

export function getMockCommunityRoadmapById(id: string) {
  return MOCK_COMMUNITY_ROADMAP_DETAILS_BY_ID[id];
}

export function getMockCommunityOwnerById(id: string) {
  return MOCK_COMMUNITY_OWNERS_BY_ID[id] ?? null;
}

/**
 * Helper function to get roadmaps grouped by category
 */
export function getRoadmapsByCategory(
  roadmaps: RoadmapResponse[],
): Map<RoadmapCategory, RoadmapResponse[]> {
  const grouped = new Map<RoadmapCategory, RoadmapResponse[]>();
  const categoryById = new Map<string, RoadmapCategory>();

  roadmaps.forEach((roadmap) => {
    const category = roadmap.category;
    if (!category?.id) {
      return;
    }

    const stableCategory = categoryById.get(category.id) ?? category;
    categoryById.set(category.id, stableCategory);

    const existing = grouped.get(stableCategory) || [];
    grouped.set(stableCategory, [...existing, roadmap]);
  });

  return grouped;
}
