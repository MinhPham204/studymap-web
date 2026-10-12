// Mock data for comments and stars

import type { Comment, ReactionType } from "../types/dto/comment.dto";
import type { StarState } from "../types/dto/star.dto";

// Current mock user (simulating logged-in user)
export const mockCurrentUser = {
  userId: "user-1",
  displayName: "You",
  avatarUrl: "/images/avatar.jpg",
};

// Mock users for comments
export const mockUsers = {
  "user-1": {
    userId: "user-1",
    displayName: "You",
    avatarUrl: "/images/avatar.jpg",
  },
  "user-2": {
    userId: "user-2",
    displayName: "Alice Chen",
    avatarUrl: "/images/avatar.jpg",
  },
  "user-3": {
    userId: "user-3",
    displayName: "Bob Smith",
    avatarUrl: "/images/avatar.jpg",
  },
  "user-4": {
    userId: "user-4",
    displayName: "Carol Johnson",
    avatarUrl: "/images/avatar.jpg",
  },
  "user-5": {
    userId: "user-5",
    displayName: "David Lee",
    avatarUrl: "/images/avatar.jpg",
  },
};

// Helper to create timestamp relative to now
const daysAgo = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

// Mock roadmap-level comments
export const mockRoadmapComments: Comment[] = [
  {
    id: "comment-1",
    roadmapId: "69c14099ca8fd0cf9a3c8e2b",
    userId: "user-2",
    author: mockUsers["user-2"],
    content:
      "This is an excellent roadmap! The structure is very clear and the progression makes sense. I'm looking forward to completing it.",
    createdAt: daysAgo(2),
    reactions: {
      like: 5,
      dislike: 0,
      userReaction: null,
    },
    replies: [
      {
        id: "reply-1-1",
        roadmapId: "69c14099ca8fd0cf9a3c8e2b",
        userId: "user-3",
        author: mockUsers["user-3"],
        content: "I agree! The third module is particularly helpful.",
        createdAt: daysAgo(1),
        parentId: "comment-1",
        reactions: {
          like: 2,
          dislike: 0,
          userReaction: null,
        },
      },
      {
        id: "reply-1-2",
        roadmapId: "69c14099ca8fd0cf9a3c8e2b",
        userId: "user-4",
        author: mockUsers["user-4"],
        content: "Thanks for the feedback! Glad you find it useful.",
        createdAt: daysAgo(0),
        parentId: "comment-1",
        reactions: {
          like: 1,
          dislike: 0,
          userReaction: null,
        },
      },
    ],
  },
  {
    id: "comment-2",
    roadmapId: "69c14099ca8fd0cf9a3c8e2b",
    userId: "user-3",
    author: mockUsers["user-3"],
    content:
      "Could someone explain the prerequisites for Module 4? I'm not sure if I need to complete all the exercises in Module 3 first.",
    createdAt: daysAgo(1),
    reactions: {
      like: 3,
      dislike: 0,
      userReaction: "like" as ReactionType,
    },
    replies: [
      {
        id: "reply-2-1",
        roadmapId: "69c14099ca8fd0cf9a3c8e2b",
        userId: "user-5",
        author: mockUsers["user-5"],
        content:
          "Yes, you should complete Module 3 first. The exercises in Module 4 build on concepts from Module 3.",
        createdAt: daysAgo(0),
        parentId: "comment-2",
        reactions: {
          like: 2,
          dislike: 0,
          userReaction: null,
        },
      },
    ],
  },
  {
    id: "comment-3",
    roadmapId: "69c14099ca8fd0cf9a3c8e2b",
    userId: "user-4",
    author: mockUsers["user-4"],
    content:
      "Great content! It would be helpful to have more practice exercises for the advanced topics.",
    createdAt: daysAgo(0),
    reactions: {
      like: 8,
      dislike: 1,
      userReaction: null,
    },
    replies: [],
  },
];

// Mock node-level comments
export const mockNodeComments: Record<string, Comment[]> = {
  "ecd1e889-d26b-4aa8-8947-06a1cd06fb1c": [
    {
      id: "node-comment-1",
      roadmapId: "69c14099ca8fd0cf9a3c8e2b",
      nodeId: "ecd1e889-d26b-4aa8-8947-06a1cd06fb1c",
      userId: "user-2",
      author: mockUsers["user-2"],
      content:
        "This introduction is very helpful. Clear explanation of the basics!",
      createdAt: daysAgo(3),
      reactions: {
        like: 4,
        dislike: 0,
        userReaction: null,
      },
      replies: [
        {
          id: "node-reply-1",
          roadmapId: "69c14099ca8fd0cf9a3c8e2b",
          nodeId: "ecd1e889-d26b-4aa8-8947-06a1cd06fb1c",
          userId: "user-3",
          author: mockUsers["user-3"],
          content: "Agreed! Made it easy to understand.",
          createdAt: daysAgo(2),
          parentId: "node-comment-1",
          reactions: {
            like: 1,
            dislike: 0,
            userReaction: null,
          },
        },
      ],
    },
    {
      id: "node-comment-2",
      roadmapId: "69c14099ca8fd0cf9a3c8e2b",
      nodeId: "ecd1e889-d26b-4aa8-8947-06a1cd06fb1c",
      userId: "user-5",
      author: mockUsers["user-5"],
      content: "Can we get more examples for this section?",
      createdAt: daysAgo(1),
      reactions: {
        like: 2,
        dislike: 0,
        userReaction: null,
      },
      replies: [],
    },
  ],
  "3ecb2033-8598-4ae3-ba3b-d9410597fe94": [
    {
      id: "node-comment-3",
      roadmapId: "69c14099ca8fd0cf9a3c8e2b",
      nodeId: "3ecb2033-8598-4ae3-ba3b-d9410597fe94",
      userId: "user-3",
      author: mockUsers["user-3"],
      content:
        "The hands-on exercises are great! Really helped solidify the concepts.",
      createdAt: daysAgo(2),
      reactions: {
        like: 6,
        dislike: 0,
        userReaction: "like" as ReactionType,
      },
      replies: [],
    },
  ],
  "9387ce7f-e1f5-4113-b542-05e82349546c": [
    {
      id: "node-comment-4",
      roadmapId: "69c14099ca8fd0cf9a3c8e2b",
      nodeId: "9387ce7f-e1f5-4113-b542-05e82349546c",
      userId: "user-4",
      author: mockUsers["user-4"],
      content: "This is challenging but rewarding. Keep up the great work!",
      createdAt: daysAgo(0),
      reactions: {
        like: 3,
        dislike: 0,
        userReaction: null,
      },
      replies: [],
    },
  ],
};

// Mock star data for roadmaps
export const mockStarStates: Record<string, StarState> = {
  "69c14099ca8fd0cf9a3c8e2b": {
    roadmapId: "69c14099ca8fd0cf9a3c8e2b",
    isStarred: false,
    starCount: 12,
  },
  "69c140fa0fbb929f3cc38529": {
    roadmapId: "69c140fa0fbb929f3cc38529",
    isStarred: true,
    starCount: 8,
  },
  "69c3f0cd62e476b4964f304d": {
    roadmapId: "69c3f0cd62e476b4964f304d",
    isStarred: false,
    starCount: 25,
  },
};

// Get comments for a specific roadmap
export const getRoadmapComments = (roadmapId: string): Comment[] => {
  return mockRoadmapComments.filter((c) => c.roadmapId === roadmapId);
};

// Get comments for a specific node
export const getNodeComments = (nodeId: string): Comment[] => {
  return mockNodeComments[nodeId] || [];
};

// Get star state for a roadmap
export const getStarState = (roadmapId: string): StarState => {
  return (
    mockStarStates[roadmapId] || {
      roadmapId,
      isStarred: false,
      starCount: 0,
    }
  );
};

// Add a new comment (for demo purposes)
export const addMockComment = (
  roadmapId: string,
  nodeId: string | undefined,
  content: string,
  parentId?: string,
): Comment => {
  const newComment: Comment = {
    id: `comment-${Date.now()}`,
    roadmapId,
    nodeId,
    userId: mockCurrentUser.userId,
    author: mockCurrentUser,
    content,
    createdAt: new Date().toISOString(),
    parentId,
    reactions: {
      like: 0,
      dislike: 0,
      userReaction: null,
    },
    replies: [],
  };

  if (nodeId) {
    if (!mockNodeComments[nodeId]) {
      mockNodeComments[nodeId] = [];
    }
    if (parentId) {
      const parentComment = mockNodeComments[nodeId].find(
        (c) => c.id === parentId,
      );
      if (parentComment) {
        if (!parentComment.replies) {
          parentComment.replies = [];
        }
        parentComment.replies.push(newComment);
      }
    } else {
      mockNodeComments[nodeId].push(newComment);
    }
  } else {
    if (parentId) {
      const parentComment = mockRoadmapComments.find((c) => c.id === parentId);
      if (parentComment) {
        if (!parentComment.replies) {
          parentComment.replies = [];
        }
        parentComment.replies.push(newComment);
      }
    } else {
      mockRoadmapComments.push(newComment);
    }
  }

  return newComment;
};

// Toggle reaction on a comment
export const toggleReaction = (
  comment: Comment,
  reaction: ReactionType,
): Comment => {
  const currentReaction = comment.reactions.userReaction;
  let newReaction: ReactionType | null = reaction;
  let likeDelta = 0;
  let dislikeDelta = 0;

  if (currentReaction === reaction) {
    // Remove reaction
    newReaction = null;
    if (reaction === "like") likeDelta = -1;
    else dislikeDelta = -1;
  } else if (currentReaction) {
    // Switch reaction
    if (reaction === "like") {
      likeDelta = 1;
      dislikeDelta = -1;
    } else {
      likeDelta = -1;
      dislikeDelta = 1;
    }
  } else {
    // Add new reaction
    if (reaction === "like") likeDelta = 1;
    else dislikeDelta = 1;
  }

  return {
    ...comment,
    reactions: {
      ...comment.reactions,
      like: comment.reactions.like + likeDelta,
      dislike: comment.reactions.dislike + dislikeDelta,
      userReaction: newReaction,
    },
  };
};
