export type UserResponse = {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: "FEMALE" | "MALE" | "OTHER";
  avatar: string | null;
  status: "ACTIVE" | "BANED" | "REMOVED";
  role: "STUDENT" | "TEACHER";
  totalFriends: number;
  totalFollowers: number;
  uid: string;
  isFollowed: boolean;
  isFriend: boolean;
  friendRequest: boolean;
};

export type RegisterRequest = {
  firstName: string;
  lastName: string;
  email: string;
  role: "STUDENT" | "TEACHER";
  gender: "MALE" | "FEMALE" | "OTHER";
  username: string;
  password: string;
};

export type UserEmailResponse = {
  userId: string;
  email: string;
  name: string;
  avatar?: string;
};

export type InviteUserRequest = {
  token: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE" | "OTHER";
};
