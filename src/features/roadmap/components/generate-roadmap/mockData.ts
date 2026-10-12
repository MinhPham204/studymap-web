import type { AIGeneratedRoadmapResponse } from "../../../../types/dto/ai.dto";

// Mock data for testing AI Generated Roadmap
export const MOCK_AI_ROADMAP: AIGeneratedRoadmapResponse = {
  name: "React.js - Beginner Roadmap",
  description:
    "A React.js roadmap focused on beginner fundamentals, from prerequisite knowledge and environment setup to JSX, components, basic hooks, routing, and state sharing with Context. Each topic is organized as a clear learning unit in a practical sequence.",
  roadmapCategoryId: "6908cc8e1b546050430dce06",
  nodes: [
    {
      nodeId: "label-1",
      label: "React.js Roadmap",
      nodeType: "NO_TOPIC_NODE",
      style: {
        position: {
          x: 0,
          y: -120,
        },
        measured: {
          width: 180,
          height: 50,
        },
        type: "label",
      },
    },
    {
      nodeId: "a3b1c2d3-4e5f-4a6b-9c7d-8e9f0a1b2c3d",
      label: "Introduction & Foundations",
      content:
        'Introduction & Foundations (extended for beginners)\n\nOverall goal: This section helps you understand the basic concepts, why they matter, and how to begin in a structured way. You get a clear overview before diving into individual topics.\n\n1) Key things to understand:\n- Core concepts: explain important terms and foundational ideas in simple language.\n- Main building blocks: list the parts involved, such as concepts, tools, and essential skills.\n- Relationships between concepts: understand how the pieces support each other.\n\n2) Why it matters:\n- Builds a strong base: solid fundamentals help you learn faster and avoid confusion later.\n- Real-world relevance: seeing how knowledge applies in practice makes learning more meaningful.\n\n3) How beginners should start:\n- Step 1: get familiar with the basics through an overview article or a short video.\n- Step 2: do a small exercise to understand how the idea works.\n- Step 3: expand gradually into variations and more complex cases.\n\n4) Study tips:\n- Learn in cycles: read, practice, review, then repeat.\n- Break content into smaller parts instead of trying to absorb everything at once.\n- Write short notes in your own words to improve recall.\n\n5) Common mistakes to avoid:\n- Skipping fundamentals before advanced topics.\n- Reading theory without trying even one practical example.\n- Comparing your pace too early instead of focusing on steady progress.\n\n6) Suggested resources:\n- Beginner-friendly overview articles and documents.\n- Step-by-step tutorials with practice examples.\n- Communities and forums for questions.\n\n7) What to do next:\n- Pick one subtopic to explore in more depth.\n- Build a small project to apply what you learned.\n- Seek feedback and revisit weak areas.\n\nSummary: A beginner-friendly foundations section should provide a broad overview, core concepts, practical starting steps, common pitfalls, and resources for self-study. The goal is to help you start with confidence and know where to go next.',
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 0,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "b4c2d3e4-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
      label: "Environment & Tools",
      content:
        "Environment & Tools are the set of software, configuration, and workflows you need to write, run, debug, and deploy code. For beginners, understanding this area helps create a stable workspace, saves time, and avoids setup-related issues.\n\n1) Basic concepts\n- Operating system: Windows, macOS, or Linux. Each has different commands and tools, but the overall ideas are similar.\n- Runtime / language: the interpreter or compiler for your language, such as Python, Node.js, or Java. Use the correct version.\n- Editor / IDE: where you write code, such as VS Code, IntelliJ, or PyCharm. IDEs often include debugging and project management tools.\n- Package manager: used to install dependencies, such as npm, pip, Maven, or Composer.\n- Version control: Git for tracking changes, collaborating, and storing code on GitHub, GitLab, or Bitbucket.\n\n2) Core tools to install\n- Git and a GitHub/GitLab account.\n- A strong editor like VS Code plus useful extensions such as linting and debugging.\n- The right runtime or language toolchain, plus version managers if needed.\n- Package managers like npm, pip, or yarn.\n- A terminal or shell such as PowerShell, Bash, or zsh.\n\n3) Development environment setup\n- Install the language versions your project expects.\n- Configure environment variables like PATH and API keys carefully, and never commit secrets.\n- Use virtual environments or containers such as Docker to isolate dependencies between projects.\n\n4) Code quality tools\n- Linters and formatters like ESLint, Prettier, Flake8, and Black keep code consistent.\n- Test tools like Jest, pytest, and JUnit let you write and run automated tests.\n- Integrated debuggers or remote debugging tools help diagnose issues.\n\n5) Deployment and basic CI/CD\n- Learn how to push code with Git to a remote repository.\n- Explore simple CI with GitHub Actions or GitLab CI to run tests and builds automatically.\n- Deploy to a staging environment before moving to production.\n\n6) Practice tips\n- Start with a small project and follow its README step by step.\n- Document install commands and configuration in a README for repeatability.\n- Back up your dev setup with dotfiles or setup scripts.\n- Read error logs, search effectively, and isolate smaller problems while debugging.\n\nSummary: Environment & Tools form the base of efficient development. Invest time in setting them up correctly, use version control, isolate dependencies, and expand into containers and CI/CD once the basics feel comfortable.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 350,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "c5d3e4f5-6a7b-4c8d-9e0f-1a2b3c4d5e6",
      label: "JSX & Render",
      content:
        "Overview\n\nJSX & Render are central concepts when building user interfaces with React. JSX is a syntax that looks like HTML but lives inside JavaScript. The render step is how React takes the JSX (React elements) and updates the browser DOM. For beginners, understanding both makes it easier to create UI components and see how they appear on the page.\n\nJSX basics\n\n- What it is: JSX is a way to write UI markup inside JavaScript. It's not a string or HTML — under the hood a build tool (like Babel) turns JSX into JavaScript calls (e.g., React.createElement).\n- Example:\n  const title = <h1>Hello, world!</h1>;\n- Embedding expressions: Use curly braces { } to insert any JavaScript expression inside JSX:\n  const name = 'Alice';\n  const greeting = <h1>Hello, {name}!</h1>;\n- Single root: A JSX fragment must return a single root node. Use a wrapper element or a fragment:\n  return (\n    <>\n      <Header />\n      <Main />\n    </>\n  );\n- Self-closing tags: Use <img /> or <input /> rather than <img></img>.\n\nJSX vs HTML differences (common traps)\n\n- className, not class: use className='btn' because class is a reserved word in JS.\n- htmlFor, not for: label uses htmlFor instead of for.\n- style: pass an object with camelCase keys: style={{ backgroundColor: 'red', fontSize: '16px' }}.\n- Attribute names are camelCased for DOM props (onClick, tabIndex).\n- You can only put expressions inside { } — you cannot put statements like if directly. Use ternary or logical operators for conditional rendering.\n\nComponents and returning JSX\n\n- Functional components are just functions that return JSX:\n  function Welcome({ name }) {\n    return <h2>Welcome, {name}!</h2>;\n  }\n- Composition: Put components inside other components: <App><Welcome name='Alice' /></App>\n- Props: Components receive props (attributes) that you can use inside them.\n\nConditional rendering\n\n- Ternary example:\n  {isLoggedIn ? <Logout /> : <Login />}\n- Short-circuit (careful): {items.length && <List items={items} />} — note if items.length is 0 it renders 0.\n\nLists and keys\n\n- When rendering lists, map to JSX and give each item a stable key:\n  items.map(item => <li key={item.id}>{item.text}</li>)\n- Keys help React identify which items changed when updating the DOM. Avoid using array indexes as keys unless items won’t reorder.\n\nEvent handling\n\n- Events use camelCase and receive functions:\n  function handleClick(e) {\n    // e is a SyntheticEvent\n  }\n  <button onClick={handleClick}>Click me</button>\n- Pass inline handlers too: <button onClick={() => doSomething(id)}>Do</button>\n\nThe render step (mounting into the DOM)\n\n- 'Render' means taking React elements (JSX) and putting/updating them in the browser DOM. React keeps a virtual representation and updates only what changed.\n- React 18+ example using the modern API:\n  import React from 'react';\n  import { createRoot } from 'react-dom/client';\n  import App from './App';\n\n  const root = createRoot(document.getElementById('root'));\n  root.render(<App />);\n- Older React (pre-18) used ReactDOM.render(<App />, document.getElementById('root')). New projects typically use createRoot.\n\nHow JSX becomes DOM\n\n- JSX is compiled to calls like React.createElement(type, props, ...children).\n- React builds a tree of elements (virtual DOM) and compares it to the previous render to update only the necessary DOM nodes (reconciliation).\n\nTips and best practices for beginners\n\n- Keep components small and focused — one responsibility each.\n- Use meaningful keys for lists, not indexes if items can reorder.\n- Use fragments (<>...</>) when you need multiple children without an extra DOM node.\n- Avoid complex logic directly in JSX; compute values above the return for clarity.\n- Remember style uses an object and camelCase properties: style={{ marginTop: 10 }}.\n- Prefer functional components and hooks for state and side effects in modern React.\n- Common mistakes to watch for: forgetting className, forgetting to return JSX from a component, trying to place statements inside { } in JSX.\n\nFinal note\n\nJSX makes UI code concise and readable by blending markup and logic. 'Render' is the action that turns your components and JSX into visible content on the screen. Learning common patterns (props, state, lists, events) and the small syntactic differences from HTML will make building React UIs much more straightforward.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 700,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "d6e4f5a6-7b8c-4d9e-8f0a-2b3c4d5e6f7",
      label: "Components & Props",
      content:
        "What are components?\n- Components are the building blocks of a UI. Think of each component as a small, reusable piece of the interface: a button, a header, a form, or even an entire page.\n- Components let you split the UI into independent, reusable pieces so you can reason about each part in isolation.\n- In modern frameworks like React, a component can be a function or a class that returns UI (often written in JSX).\n\nWhat are props?\n- Props (short for properties) are the way parents pass data and configuration down to child components.\n- Props make components reusable and configurable: the same component can render differently depending on the props it receives.\n- Props are read-only inside the child component. A child should never mutate its props; instead, it can raise events or call callbacks provided by the parent.\n\nBasic examples (conceptual):\n- Functional component receiving props:\n  function Greeting(props) {\n    return <h1>Hello, {props.name}!</h1>;\n  }\n  // Usage: <Greeting name={'Alice'} />\n\n- Using destructuring and children:\n  function Card({ title, children }) {\n    return (\n      <div className={'card'}>\n        <h2>{title}</h2>\n        <div>{children}</div>\n      </div>\n    );\n  }\n  // Usage: <Card title={'Welcome'}>This is the card content</Card>\n\nImportant ideas for beginners:\n- One-way data flow: data goes from parent to child via props. This keeps data flow predictable.\n- Keep components small and focused: a component should do one job well.\n- Composition over inheritance: build complex UIs by combining small components.\n- Default values and validation: you can supply default props and use prop-type checks or TypeScript to document the expected props.\n- Avoid passing too much data via props (prop drilling). If many nested components need the same data, consider context or a state management solution.\n\nPractical tips:\n- Pass only the data a child needs, not an entire large object.\n- Prefer passing callbacks for behavior (onClick, onSubmit) rather than letting children change parent state directly.\n- Use clear prop names (label, value, onChange) so components are self-documenting.\n\nSummary:\n- Components = reusable UI units. Props = inputs that configure those units. Together they let you build flexible, maintainable interfaces by composing small pieces and passing data down in a predictable way.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 1050,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "e7f5a6b7-8c9d-4e0f-9a1b-3c4d5e6f7a8",
      label: "useState & State",
      content:
        "What \"state\" means in a React component:\n- State is data that a component keeps track of and that can change over time. When state changes, React re-renders the component so the UI stays in sync with the data.\n\nWhy use useState:\n- useState is a React Hook that lets you add state to a function component. Before hooks, only class components could have state. useState is simple and commonly used for local component state (like form input values, toggles, counters).\n\nBasic syntax and example:\n- Declaration: const [value, setValue] = useState(initialValue)\n  - value is the current state value.\n  - setValue is a function you call to change the state.\n  - initialValue can be a number, string, object, array, boolean, or a function that returns the initial value.\n\nExample (counter):\n- const [count, setCount] = useState(0)\n- To increment: setCount(count + 1)\n- If the new value depends on the previous value, use the functional form to avoid stale values:\n  setCount(prevCount => prevCount + 1)\n\nWorking with text inputs:\n- const [text, setText] = useState('')\n- <input value={text} onChange={e => setText(e.target.value)} />\n- This keeps the input controlled by React state so the UI always reflects the state.\n\nUpdating objects and arrays:\n- Do not mutate state directly. Instead, create a new object/array when updating.\n- For objects: setUser(prev => ({ ...prev, name: 'New Name' }))\n- For arrays: setList(prev => [...prev, newItem])\n- This immutability allows React to detect changes and re-render correctly.\n\nMultiple pieces of state vs one object:\n- You can call useState multiple times for different values: const [a, setA] = useState(...); const [b, setB] = useState(...)\n- Or keep related values in a single object: const [form, setForm] = useState({name: '', email: ''})\n- Both approaches are valid; using separate state variables can be simpler and avoid accidental overwrites.\n\nRe-renders and performance:\n- Calling a setter (setValue) triggers a re-render of that component (and its children). React batches updates inside event handlers.\n- Avoid unnecessary state updates (e.g., setting state to the same value) to reduce extra renders.\n\nWhen not to use state:\n- If a value never changes, keep it as a plain variable or constant.\n- For values that don’t affect rendering (like focus timers or mutable DOM references), consider useRef instead.\n- For app-wide shared state, use context, Redux, or other state management solutions.\n\nCommon pitfalls and tips:\n- Don’t mutate state directly (no direct changes to objects/arrays inside state).\n- Use the functional updater (prev => ...) when new state depends on previous state.\n- Keep state minimal — store only what you need to render the UI; derive other values from state when possible.\n\nSummary in one line:\n- useState gives function components a way to hold and update data over time; update it via the setter, avoid direct mutation, and React will re-render the UI to reflect the new state.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 1400,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "f8a6b7c8-9d0e-4f1a-8b2c-4d5e6f7a8b9",
      label: "Events & Forms",
      content:
        "Overview\nEvents and forms are two fundamental concepts when building user interfaces, especially on the web. Events are actions triggered by users or the browser, such as clicks, key presses, mouse movement, and value changes. Forms are collections of input elements used to gather data from users.\n\nWhy events matter\nEvents let an application respond to interaction. When a user performs an action, the browser emits an event object containing details such as event type, target element, pressed key, or mouse position. That lets you run code to update the UI or send data to the server.\n\nListening to events\nTo handle an event, you attach a listener to an element. Two common patterns are:\n- HTML inline: <button onclick=\"handleClick()\">Click</button>\n- JavaScript: element.addEventListener('click', handleClick)\nUsing addEventListener is generally preferred because it keeps behavior separate from markup and is easier to manage.\n\nThe event object\nEvent handlers usually receive a parameter named event or e. It contains useful details such as e.target, and methods like e.preventDefault() or e.stopPropagation(). Understanding the event object helps you handle interactions safely and correctly.\n\nCommon event types\n- click\n- input\n- change\n- submit\n- focus / blur\n- keydown / keyup / keypress\n\nEvent propagation\nEvents move through the DOM in two phases: capturing and bubbling. By default, addEventListener listens during bubbling. Understanding this helps with debugging and event delegation.\n\nEvent delegation\nInstead of attaching listeners to every child element, you can attach one listener to a parent and inspect e.target. This saves memory and works well with dynamic lists.\n\nWorking with forms\nForms often submit data through HTTP using GET or POST. The submit event fires before the browser sends data, so you can call e.preventDefault() to handle submission with JavaScript instead. To read values, use element.value or FormData.\n\nValidation\nThere are two layers of validation: built-in HTML5 validation and JavaScript validation for more complex rules. Always validate again on the server because client-side validation can be bypassed.\n\nAccessibility and UX\n- Use labels so users and screen readers understand each input.\n- Support keyboard navigation and clear error states.\n- Use ARIA attributes where needed.\n\nSecurity\nNever trust form input. Sanitize and validate data on the server to reduce risks like XSS and SQL injection. Escape output when showing user-entered data again.\n\nDebugging tips\n- Use console.log(e) to inspect the event object.\n- Compare e.target and e.currentTarget when behavior is confusing.\n- Check whether preventDefault or stopPropagation is blocking something.\n\nShort examples\n- Button click: button.addEventListener('click', (e) => { console.log('Clicked', e.target); })\n- Prevent form submission and collect data: form.addEventListener('submit', (e) => { e.preventDefault(); const data = new FormData(form); /* handle data */ })\n\nSummary\nUnderstanding events and forms helps you build interactive interfaces and process user input effectively. Start with common events like click, input, and submit, then add validation, accessibility, and asynchronous handling as you progress.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 1750,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "a9b7c8d9-0e1f-4a2b-9c3d-5e6f7a8b9c0",
      label: "Lists & Keys",
      content:
        "A beginner-friendly explanation of Lists & Keys, a common pattern in UI libraries like React:\n\n1) What is a list?\n- A list is usually an array of data that you want to render repeatedly in the UI, such as users, posts, or menu items.\n- Instead of creating each element manually, you usually loop through data with map and return UI for each item.\n\n2) Rendering a list\n- The idea is simple: iterate through the array and return one element per item.\n- Example: items.map(item => <li key={item.id}>{item.name}</li>)\n\n3) Why keys matter\n- A key helps the UI library identify each item when updating the interface.\n- When data changes, keys let the framework match old and new elements so it can reuse DOM nodes efficiently and preserve child state.\n- If keys are unstable, the UI can jump, lose state, or update the wrong item.\n\n4) How to choose keys\n- A key must be unique among siblings in the same list.\n- It should stay stable across renders as long as the item still exists.\n- Avoid Math.random(), Date.now(), or array indexes when items can move or be inserted/removed.\n\n5) When is using the array index acceptable?\n- Only when the list is static and items never change order, get inserted, or get removed.\n- Otherwise, indexes often cause subtle bugs and state mismatches.\n\n6) Technical notes\n- Keys are for the framework's diffing process and are not passed into child props automatically.\n- Keys only need to be unique within the current list, not the entire app.\n- If your data has no clear id, generate a stable one when the data is created, not on every render.\n\n7) Quick summary\n- Use map to render lists.\n- Assign stable, unique keys, usually from your data id.\n- Avoid indexes unless the list never changes.\n- Good keys help the framework update the UI efficiently and keep state in the right place.\n\nFollowing these rules helps you avoid common bugs and improve performance when rendering lists.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 2100,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "b0c8d9e0-1f2a-4b3c-8d4e-6f7a8b9c0d1",
      label: "useEffect & Lifecycle",
      content:
        "An expanded beginner explanation of useEffect and lifecycle in React:\n\n1) What is useEffect?\n- useEffect is a Hook that lets you perform side effects in function components, such as calling APIs, subscribing to events, running timers, or updating the DOM outside React.\n- It runs after rendering, once the DOM has been updated, so it does not block the UI from appearing.\n\n2) Basic syntax\n- useEffect takes an effect function and a dependency array.\n- Example:\n  useEffect(() => {\n    // runs when the effect is triggered\n    return () => {\n      // optional cleanup before the next effect or on unmount\n    }\n  }, [deps])\n\n3) Common scenarios\n- Run once on mount:\n  useEffect(() => {\n    // run once\n  }, [])\n\n- Run when a value changes:\n  useEffect(() => {\n    // run when value changes\n  }, [value])\n\n- No dependency array means the effect runs after every render, which is often not what you want.\n\n- Cleanup for subscriptions or timers:\n  useEffect(() => {\n    const id = setInterval(() => {\n      // work\n    }, 1000)\n    return () => clearInterval(id)\n  }, [])\n\n4) Async work\n- Do not pass an async function directly to useEffect. Create one inside instead.\n- Use AbortController if you need to cancel a request when the component unmounts.\n\n5) Common mistakes\n- Missing dependencies can lead to stale closures or incorrect behavior.\n- Updating state inside an effect without understanding dependencies can cause loops.\n- If the next state depends on previous state, manage it carefully.\n- Use useRef for mutable values that should not trigger rerenders.\n- The react-hooks/exhaustive-deps ESLint rule is useful.\n\n6) Best practices\n- Keep effects focused: one responsibility per effect.\n- Always clean up subscriptions to avoid memory leaks.\n- Never call hooks conditionally.\n- Remember effects run after render. If something must be computed before render, calculate it directly or with memoization.\n\nSummary\n- useEffect helps function components manage side effects.\n- The dependency array controls when it runs.\n- Cleanup keeps things safe and predictable.\n- Understanding its lifecycle mapping makes it easier to move from class components to function components.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 2450,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "c1d9e0f1-2a3b-4c4d-9e5f-7a8b9c0d1e2",
      label: "API Calls & Side Effects",
      content:
        "API Calls & Side Effects - an expanded beginner explanation\n\n1) What is an API call?\n- An API is an interface that allows systems to communicate. Calling an API means sending a request to another service and receiving a response.\n- API calls often use HTTP methods such as GET, POST, PUT/PATCH, and DELETE.\n\n2) What are side effects?\n- A side effect is any action that changes state outside the current function, such as writing to a database, sending email, updating files, or changing remote data through an API.\n- A pure function, by contrast, only computes and returns a result.\n\n3) Why side effects matter in API calls\n- Changes are not always easy to undo.\n- Network failures, timeouts, or retries can create inconsistent results.\n- Actions with side effects often require authentication and authorization.\n\n4) Basic rules for side-effecting API calls\n- Use the correct HTTP method for the job.\n- Aim for idempotency where possible so retries are safer.\n- Use HTTPS and secure tokens for sensitive actions.\n- Validate input before sending it to the backend.\n\n5) Error handling and retries\n- Distinguish between network errors, server errors, and client errors.\n- Retry only temporary failures, and use exponential backoff.\n- Avoid retrying non-idempotent requests unless you have an idempotency mechanism.\n\n6) Transactions and rollback\n- For workflows with multiple state changes, consider transactions or rollback strategies on the server.\n- On the client, show clear states like processing, success, or failure, and offer retry when appropriate.\n\n7) Performance and limits\n- Respect external API rate limits.\n- Cache read-only data where it makes sense.\n\n8) Logging and monitoring\n- Log enough context such as time, endpoint, payload, and status without exposing sensitive data.\n- Set alerts for repeated failures or elevated error rates.\n\n9) Simple examples\n- Reading data with fetch and async/await.\n- Sending a POST request with an idempotency key when needed.\n\n10) Summary\n- API calls are how systems communicate, and side effects are the external changes those calls can trigger.\n- Design carefully: use the right HTTP method, plan for retries, protect sensitive actions, and monitor behavior.\n\nIf you want deeper examples, you can expand this section later with language-specific code or testing patterns.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 2800,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "d2e0f1a2-3b4c-4d5e-8f6a-8b9c0d1e2f3",
      label: "React Router",
      content:
        "What is React Router?\n\nReact Router is the standard library for handling navigation in single-page React applications. It maps URL paths to React components so the UI updates when the URL changes without a full page reload. This gives you the feel of a multi-page app while staying on the client side.\n\nWhy use it?\n- Keeps UI in sync with the URL\n- Enables bookmarking and browser navigation (back/forward)\n- Supports nested layouts, dynamic routes, and route-based code splitting\n\nCore concepts (v6 and later)\n- Router: a provider component that enables routing context, most commonly BrowserRouter\n- Routes and Route: Routes wraps Route elements; each Route maps a path to an element (component)\n- Link and NavLink: replace anchor tags for internal navigation without reloading\n- useParams: reads dynamic segments from the URL (eg. :id)\n- useNavigate: imperatively navigate in event handlers\n- useLocation: read the current location object\n- Outlet: placeholder for nested route children\n- \"index\" routes: default child route\n- wildcard route ('*'): catch-all often used for 404 pages\n\nQuick example\n\nimport { BrowserRouter, Routes, Route, Link } from 'react-router-dom'\n\nfunction App() {\n  return (\n    <BrowserRouter>\n      <nav>\n        <Link to='/'>Home</Link>\n        <Link to='/about'>About</Link>\n      </nav>\n      <Routes>\n        <Route path='/' element={<Home />} />\n        <Route path='about' element={<About />} />\n        <Route path='*' element={<NotFound />} />\n      </Routes>\n    </BrowserRouter>\n  )\n}\n\nDynamic route example\n- Define: <Route path='users/:id' element={<UserProfile />} />\n- Read id inside component: const { id } = useParams()\n\nProgrammatic navigation\n- const navigate = useNavigate()\n- navigate('/dashboard') or navigate(-1) to go back\n\nNested routes and Layouts\n- Use a parent Route whose element renders common UI (like a sidebar) and includes <Outlet /> where child routes render\n- Child routes are defined as nested Route elements inside the parent\n\nProtected routes\n- Wrap protected content in a component that checks auth and returns either the child element or <Navigate to='/login' replace />\n\nTips and gotchas for beginners\n- Wrap your app in BrowserRouter once (often in index.js)\n- Use Link instead of anchor tags to avoid full page reloads\n- If your app is served from a server, configure the server to return index.html for unknown routes so client-side routing works on refresh\n- Remember route matching is relative; in v6 exact is replaced by the matching algorithm and index routes\n- Keep an eye on dependencies in useEffect when reading params or location\n- Consult the React Router docs for advanced patterns and migraton notes (v5 -> v6 has breaking changes)\n\nNext steps\n- Install with: npm install react-router-dom\n- Start by converting static navigation to Links and mapping a couple of routes\n- Try a dynamic route and a nested layout to understand Outlet and nested rendering\n\nResources\n- Official docs: reactrouter.com (contains guides, API reference and examples)\n- Look for tutorials titled \"React Router v6\" if you see older examples mentioning Switch or other v5 APIs",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 3150,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "e3f1a2b3-4c5d-4e6f-9a7b-9c0d1e2f3a4",
      label: "Context API",
      content:
        'What the Context API is:\nThe Context API is a feature in React that lets you share data across many components without having to pass props down through every level ("prop drilling"). It is ideal for values that many components need, such as theme, authentication status, locale, or user settings.\n\nCore concepts (simple terms):\n- Context: a container for a value that you want to share. Create it with React.createContext(defaultValue).\n- Provider: a component that supplies the context value to all components below it in the tree. It uses a "value" prop.\n- Consumer / useContext: ways to read the value. "Consumer" is a render-prop component; "useContext" is the simpler hook for functional components.\n\nBasic steps to use Context:\n1) Create a context: const ThemeContext = React.createContext(\'light\');\n2) Wrap part of your app with a provider: <ThemeContext.Provider value={"dark"}>...children...</ThemeContext.Provider>\n3) Read the value inside a descendant:\n   - Functional components: const theme = React.useContext(ThemeContext);\n   - Class components or other patterns: <ThemeContext.Consumer>{value => /* use value */}</ThemeContext.Consumer>\n\nSmall example (JSX):\n// create\nconst ThemeContext = React.createContext(\'light\');\n\n// provide\nfunction App() {\n  return (\n    <ThemeContext.Provider value={"dark"}>\n      <Toolbar />\n    </ThemeContext.Provider>\n  );\n}\n\n// consume with hook\nfunction ThemedButton() {\n  const theme = React.useContext(ThemeContext);\n  return <button className={theme}>Click me</button>;\n}\n\n// consume with Consumer\nfunction OtherButton() {\n  return (\n    <ThemeContext.Consumer>\n      {value => <button className={value}>Click me</button>}\n    </ThemeContext.Consumer>\n  );\n}\n\nPractical tips and gotchas for beginners:\n- Use Context for "global-ish" data (theme, auth, locale), not for all state. For very frequently changing values, context can cause many re-renders.\n- Prefer multiple small contexts (one per concern) rather than a single big context object.\n- Memoize the provider value (e.g., useMemo) when the value is an object, to avoid unnecessary re-renders:\n  const value = React.useMemo(() => ({ user }), [user]);\n  <UserContext.Provider value={value}>...\n- If no Provider is above a consumer, the default value passed to createContext is used.\n- For debugging, set Context.displayName = \'ThemeContext\' so it shows up nicely in React DevTools.\n\nWhen to use Context vs props:\n- Use props when data only needs to go through a few levels and passing explicitly makes the flow clear.\n- Use Context when many distant components need the same value and prop drilling becomes cumbersome.\n\nSummary: Context API is a built-in, lightweight way to share values across your component tree. Learn to create a context, provide a value, and consume it (preferably with useContext) while keeping provider values stable and contexts focused on single concerns.',
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 3500,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "f4a2b3c4-5d6e-4f7a-8b8c-0d1e2f3a4b5",
      label: "Debugging & Practice",
      content:
        "An expanded beginner explanation of Debugging & Practice:\n\n1) What is debugging?\nDebugging is the process of finding the cause of a problem in a program and fixing it. It is a core skill for every developer because it is not just about correcting errors, but also understanding why they happened.\n\n2) Debugging mindset\n- Stay calm and work systematically instead of guessing.\n- Repeat a simple loop: reproduce, isolate, hypothesize, test, fix, verify.\n- Treat bugs as a normal part of development and a chance to learn.\n\n3) Basic debugging steps\n- Reproduce the issue reliably.\n- Read the error message and logs carefully.\n- Isolate the smallest part of the code that still fails.\n- Form a hypothesis about the cause.\n- Test that hypothesis with logs, breakpoints, or unit tests.\n- Fix the issue and run regression checks.\n\n4) Helpful tools for beginners\n- console.log or print statements for quick inspection.\n- A debugger in your IDE to step through code and inspect variables.\n- Unit tests for verifying behavior in small pieces.\n- Linters and static analysis tools to catch issues earlier.\n- Version control to compare changes and trace regressions.\n\n5) Practical tips\n- Start where the stack trace points.\n- Verify input data because many bugs come from bad assumptions.\n- Break large problems into smaller parts.\n- Use rubber duck debugging to explain your logic out loud.\n\n6) Practice ideas\n- Fix buggy exercises.\n- Add a small feature and intentionally debug mistakes.\n- Pair debug with someone else.\n- Write tests for existing code.\n- Practice debugging katas to improve reasoning.\n\n7) Learning notes\n- Keep a personal record of common bugs and solutions.\n- Be patient with complex issues.\n- Read real codebases to recognize patterns faster.\n\nSummary\nDebugging combines structured thinking, the right tools, and deliberate practice. Start with simple techniques like reproducing bugs, reading logs, and using breakpoints, then build up to stronger testing and diagnosis habits over time.",
      nodeType: "TOPIC_NODE",
      style: {
        position: {
          x: 3850,
          y: 0,
        },
        measured: {
          width: 280,
          height: 120,
        },
        type: "rectangle topic",
      },
    },
    {
      nodeId: "paragraph-1",
      label:
        "A React.js learning roadmap focused on beginner fundamentals, from prerequisites and environment setup to JSX, components, basic hooks, routing, and state sharing with Context.",
      nodeType: "NO_TOPIC_NODE",
      style: {
        position: {
          x: 4250,
          y: 0,
        },
        measured: {
          width: 320,
          height: 120,
        },
        type: "paragraph",
      },
    },
  ],
  edges: [
    {
      edgeId: "edge-1",
      source: "a3b1c2d3-4e5f-4a6b-9c7d-8e9f0a1b2c3d",
      target: "b4c2d3e4-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-2",
      source: "b4c2d3e4-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
      target: "c5d3e4f5-6a7b-4c8d-9e0f-1a2b3c4d5e6",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-3",
      source: "c5d3e4f5-6a7b-4c8d-9e0f-1a2b3c4d5e6",
      target: "d6e4f5a6-7b8c-4d9e-8f0a-2b3c4d5e6f7",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-4",
      source: "d6e4f5a6-7b8c-4d9e-8f0a-2b3c4d5e6f7",
      target: "e7f5a6b7-8c9d-4e0f-9a1b-3c4d5e6f7a8",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-5",
      source: "e7f5a6b7-8c9d-4e0f-9a1b-3c4d5e6f7a8",
      target: "f8a6b7c8-9d0e-4f1a-8b2c-4d5e6f7a8b9",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-6",
      source: "f8a6b7c8-9d0e-4f1a-8b2c-4d5e6f7a8b9",
      target: "a9b7c8d9-0e1f-4a2b-9c3d-5e6f7a8b9c0",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-7",
      source: "a9b7c8d9-0e1f-4a2b-9c3d-5e6f7a8b9c0",
      target: "b0c8d9e0-1f2a-4b3c-8d4e-6f7a8b9c0d1",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-8",
      source: "b0c8d9e0-1f2a-4b3c-8d4e-6f7a8b9c0d1",
      target: "c1d9e0f1-2a3b-4c4d-9e5f-7a8b9c0d1e2",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-9",
      source: "c1d9e0f1-2a3b-4c4d-9e5f-7a8b9c0d1e2",
      target: "d2e0f1a2-3b4c-4d5e-8f6a-8b9c0d1e2f3",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-10",
      source: "d2e0f1a2-3b4c-4d5e-8f6a-8b9c0d1e2f3",
      target: "e3f1a2b3-4c5d-4e6f-9a7b-9c0d1e2f3a4",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-11",
      source: "e3f1a2b3-4c5d-4e6f-9a7b-9c0d1e2f3a4",
      target: "f4a2b3c4-5d6e-4f7a-8b8c-0d1e2f3a4b5",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-12",
      source: "d6e4f5a6-7b8c-4d9e-8f0a-2b3c4d5e6f7",
      target: "a9b7c8d9-0e1f-4a2b-9c3d-5e6f7a8b9c0",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-13",
      source: "e7f5a6b7-8c9d-4e0f-9a1b-3c4d5e6f7a8",
      target: "a9b7c8d9-0e1f-4a2b-9c3d-5e6f7a8b9c0",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-14",
      source: "b0c8d9e0-1f2a-4b3c-8d4e-6f7a8b9c0d1",
      target: "c1d9e0f1-2a3b-4c4d-9e5f-7a8b9c0d1e2",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
    {
      edgeId: "edge-15",
      source: "c1d9e0f1-2a3b-4c4d-9e5f-7a8b9c0d1e2",
      target: "e3f1a2b3-4c5d-4e6f-9a7b-9c0d1e2f3a4",
      style: {
        sourceHandle: "right-out",
        targetHandle: "left-in",
        type: "smoothstep",
        animated: false,
        markerEnd: "arrow",
      },
    },
  ],
};
