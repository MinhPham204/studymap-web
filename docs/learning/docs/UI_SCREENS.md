# UI Screens Documentation

This document describes the frontend screens based on the demo implementation.

## Screen Overview

| Screen            | File                                | Description                | User Role |
| ----------------- | ----------------------------------- | -------------------------- | --------- |
| Teacher Dashboard | `dashboard-quizz-teacher-page.html` | Manage all quizzes         | Teacher   |
| Quiz Editor       | `edit-quizz-page.html`              | Create/edit quiz questions | Teacher   |
| Student Dashboard | `dashboard-quizz-student-page.html` | Browse and track quizzes   | Student   |
| Quiz Taking       | `make-quizz-page.html`              | Take a quiz                | Student   |

---

## 1. Teacher Dashboard

**File:** `dashboard-quizz-teacher-page.html`

### Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  🟣 StudyMap     [Home] [Learning] [Analytics]           👤 Admin  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  📚 Learning Center                        [+ Create Quiz]      │
│  Manage quizzes, schedules, and visibility.                     │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │ 🔍 Search quizzes...  │ All Roadmaps ▼│ All Status ▼ │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                 │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐    │
│  │ Quiz Card 1     │ │ Quiz Card 2     │ │ Quiz Card 3     │    │
│  │ ⚛️ ReactJS       │ │ ☕ Java          │ │ ⚛️ ReactJS       │    │
│  │ 📝 20 Questions │ │ 📝 15 Questions │ │ 📝 10 Questions │    │
│  │ ⏱️ 10 min       │ │ ⏱️ 45 min       │ │ ⏱️ 20 min       │    │
│  │ [Edit] [Toggle] │ │ [Edit] [Toggle] │ │ [Edit] [Toggle] │    │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Features

- **Header Navigation**: Home, Learning (active), Analytics tabs
- **Create Quiz Button**: Opens modal for new quiz creation
- **Search & Filters**:
  - Search by quiz title
  - Filter by Roadmap (Frontend with ReactJS, Java Backend Developer, Learn C#)
  - Filter by Visibility (Visible to Students, Hidden)

### Quiz Card Components

| Element           | Description                                        |
| ----------------- | -------------------------------------------------- |
| Badge             | Roadmap icon with color (React/Java/C#)            |
| Title             | Quiz name                                          |
| Visibility Toggle | Show/Hide quiz from students                       |
| Meta Info         | Duration, Question count, Pass score, Max attempts |
| Schedule          | Start/End dates (expired shown in different style) |
| Actions           | Edit, Delete, Toggle visibility                    |

### Create Quiz Modal

```
┌──────────────────────────────────────────┐
│  Create New Quiz                      ✕  │
├──────────────────────────────────────────┤
│  Quiz Title: [________________]          │
│  Roadmap:    [Frontend with ReactJS ▼]   │
│  Description: [________________]         │
│                                          │
│  Time Limit (min): [10]  Max Attempts: [1]│
│  Start Date: [____]      End Date: [____]│
│                                          │
│  ☐ Set Passing Score                     │
│  Pass Score: [70] %                      │
│                                          │
│           [Cancel]  [Create Quiz]        │
└──────────────────────────────────────────┘
```

---

## 2. Quiz Editor

**File:** `edit-quizz-page.html`

### Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  ← JavaScript Fundamentals                    ⚙️ [Save & Exit] │
│    ✓ Auto-saving...                                            │
├────────────────────┬────────────────────────────────────────────┤
│  Questions List    │                                            │
│  ┌──────────────┐  │  ┌────────────────────────────────────┐    │
│  │ Q1  MULTIPLE │  │  │ Question 1      [Multiple Choice ▼]│    │
│  │ What is the..│  │  │                      Points: [10]  │    │
│  └──────────────┘  │  ├────────────────────────────────────┤    │
│  ┌──────────────┐  │  │ Question Text:                     │    │
│  │ Q2 TRUE/FALSE│  │  │ ┌────────────────────────────────┐ │    │
│  │ HTML stands..│  │  │ │ What is the output...          │ │    │
│  └──────────────┘  │  │ └────────────────────────────────┘ │    │
│                    │  │                                    │    │
│                    │  │ Media (Optional):                  │    │
│                    │  │ ┌──────────────────────────────┐   │    │
│                    │  │ │ 🖼️ Drag & drop or browse     │   │    │
│                    │  │ └──────────────────────────────┘   │    │
│                    │  │                                    │    │
│                    │  │ Options:                           │    │
│                    │  │ [A] [Object    ] ◉ (correct)       │    │
│                    │  │ [B] [Array     ] ○                 │    │
│                    │  │ [C] [Undefined ] ○                 │    │
│                    │  │ [D] [String    ] ○                 │    │
│                    │  │ [+ Add option]                     │    │
│                    │  │                                    │    │
│  [+ Add Question]  │  │    [🗑️ Delete]      [📋 Duplicate] │    │
└────────────────────┴────────────────────────────────────────────┘
```

### Question Types

#### Multiple Choice

- 4 answer options (A, B, C, D)
- Click circle to mark correct answer
- Add more options button

#### True/False

- Two large selectable cards: TRUE / FALSE
- Click to select correct answer

#### Short Answer

- Single text input field
- Warning: "Exact match is required for auto-grading"

### Sidebar Features

- Question count badge
- Question preview with type icon
- Click to switch between questions
- Delete button (hidden on active)
- Add Question button at bottom

### Actions

| Button       | Action                               |
| ------------ | ------------------------------------ |
| Save & Exit  | Save changes and return to dashboard |
| Delete       | Remove current question              |
| Duplicate    | Copy current question                |
| Add Question | Create new blank question            |

---

## 3. Student Dashboard

**File:** `dashboard-quizz-student-page.html`

### Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  🎓 StudyMap Student                     Alex Student • Level 5    │
│                                              1,200 XP           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  My Learning Path                                               │
│  Track your progress and continue learning.                     │
│                                                                 │
│  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ │
│  │ ✓ Completed      │ │ ⭐ Avg. Score     │ │ 🔥 Day Streak    │ │
│  │   12 / 40        │ │   85%            │ │   5 Days         │ │
│  └──────────────────┘ └──────────────────┘ └──────────────────┘ │
│                                                                 │
│  🔍 Search topics...              [All Quizzes ▼]               │
│                                                                 │
│  ⚛️ Frontend with ReactJS                                        │
│  ├─────────────────────────────────────────────────────────────┤ │
│  │ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ │ │
│  │ │ ✓ PASSED        │ │ ✗ FAILED        │ │ 🆕 NEW          │ │ │
│  │ │ JS Fundamentals │ │ React Hooks     │ │ State Mgmt      │ │ │
│  │ │ Score: 85%      │ │ Score: 75%      │ │ 20 Qs • 35m     │ │ │
│  │ │ Try 1/3         │ │ Try 1/1         │ │ 3 attempts      │ │ │
│  │ │ [Review][Retake]│ │ [Review]        │ │ [Start Quiz →]  │ │ │
│  │ └─────────────────┘ └─────────────────┘ └─────────────────┘ │ │
│                                                                 │
│  ☕ Java Backend Developer                                       │
│  ...                                                            │
└─────────────────────────────────────────────────────────────────┘
```

### Progress Stats Cards

| Card       | Icon | Description                  |
| ---------- | ---- | ---------------------------- |
| Completed  | ✓    | X / Total quizzes completed  |
| Avg. Score | ⭐   | Average score percentage     |
| Day Streak | 🔥   | Consecutive days of activity |

### Filters

- **Search**: Filter by quiz title
- **Status Filter**: All Quizzes, Completed, To Do

### Quiz Card States

#### New Quiz (Not Started)

- "New" badge
- Difficulty badge (Easy/Medium/Hard)
- Duration, Question count, Max attempts
- **[Start Quiz →]** button

#### Completed Quiz (Passed)

- Green checkmark icon
- Green border
- Score percentage
- Attempt count (e.g., "Try 1/3")
- **[Review]** button
- **[Retake]** button (if attempts remaining)

#### Completed Quiz (Failed)

- Red X icon
- Red border
- Score percentage
- Attempt count
- **[Review]** button only (if max attempts reached)
- **[Review]** + **[Retake]** (if attempts remaining)

---

## 4. Quiz Taking Screen

**File:** `make-quizz-page.html`

### Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  Ⓜ️  JavaScript Fundamentals          TIME: 14:32   [Report]    │
│     Mid-term Exam                              [Submit Quiz]    │
├─────────────────────────────────────────────────────────┬───────┤
│                                                         │       │
│  ████████████░░░░░░░░░░░░░░░░░░  (Progress: 40%)       │ 👤     │
│                                                         │ Name  │
│  ┌───────────────────────────────────────────────────┐ │ ID    │
│  │ Question 3 / 5                              🚩    │ │       │
│  │                                                   │ │ Q     │
│  │ Which method adds one or more elements to the    │ │ Palette│
│  │ end of an array?                                 │ │       │
│  │                                                   │ │[1][2] │
│  │ ┌─────────────────────────────────────────────┐  │ │[3][4] │
│  │ │ ○  push()                                   │  │ │[5]    │
│  │ └─────────────────────────────────────────────┘  │ │       │
│  │ ┌─────────────────────────────────────────────┐  │ │ Legend│
│  │ │ ○  pop()                                    │  │ │ 🟢 Done│
│  │ └─────────────────────────────────────────────┘  │ │ 🔵 Now │
│  │ ┌─────────────────────────────────────────────┐  │ │ 🚩 Flag│
│  │ │ ○  shift()                                  │  │ │       │
│  │ └─────────────────────────────────────────────┘  │ │       │
│  │ ┌─────────────────────────────────────────────┐  │ │       │
│  │ │ ○  unshift()                                │  │ │       │
│  │ └─────────────────────────────────────────────┘  │ │       │
│  │                                                   │ │       │
│  └───────────────────────────────────────────────────┘ │       │
│                                                         │       │
│  [← Previous]                            [Next Question →]     │
│                                                         │       │
└─────────────────────────────────────────────────────────┴───────┘
```

### Features

#### Header

- Quiz title and subtitle
- Countdown timer (mm:ss format)
- Report button (flag issues)
- Submit Quiz button

#### Progress Bar

- Visual progress indicator
- Updates as questions are answered

#### Question Area

- Question number indicator (e.g., "Question 3 / 5")
- Flag button (bookmark for review)
- Question text
- Code snippet block (if applicable)
- Answer options with selection state

#### Sidebar (Desktop)

- Student info (name, ID)
- Question Palette grid (5 columns)
- Color legend:
  - Green: Answered
  - Blue: Current
  - Flag icon: Flagged for review

#### Navigation

- Previous / Next buttons
- Last question shows "Submit Quiz" instead of "Next"

### Question Palette States

| State      | Style                     | Description                |
| ---------- | ------------------------- | -------------------------- |
| Answered   | Green background          | Question has been answered |
| Current    | Blue background with ring | Currently viewing          |
| Flagged    | Flag icon overlay         | Marked for review          |
| Unanswered | White/gray                | Not yet answered           |

### Timer Behavior

- Counts down from quiz time limit
- Shows on both desktop header and mobile footer
- Auto-submits when time expires

### Mobile Responsive

- Timer and palette shown in bottom fixed bar
- Collapsible question list

---

## Color Scheme

### Roadmap Colors

| Roadmap                | Text Color        | Background     | Icon                 |
| ---------------------- | ----------------- | -------------- | -------------------- |
| Frontend with ReactJS  | `text-blue-500`   | `bg-blue-50`   | `fa-brands fa-react` |
| Java Backend Developer | `text-orange-500` | `bg-orange-50` | `fa-brands fa-java`  |
| Learn C#               | `text-purple-500` | `bg-purple-50` | `fa-solid fa-code`   |

### Status Colors

| Status  | Color                 | Usage                       |
| ------- | --------------------- | --------------------------- |
| Pass    | Green (`green-500`)   | Passed quiz, correct answer |
| Fail    | Red (`red-500`)       | Failed quiz, wrong answer   |
| New     | Blue (`blue-500`)     | New/untaken quiz            |
| Warning | Yellow (`yellow-500`) | Flagged, caution            |

### Difficulty Badges

| Difficulty | Style      |
| ---------- | ---------- |
| Easy       | Gray badge |
| Medium     | Gray badge |
| Hard       | Gray badge |

---

## Responsive Design Notes

- **Desktop**: Full sidebar visible, spacious layout
- **Tablet**: Sidebar collapsible, cards in 2 columns
- **Mobile**:
  - Single column card layout
  - Bottom navigation bar for quiz taking
  - Collapsible panels
