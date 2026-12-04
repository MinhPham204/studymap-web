import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, Check, Copy, FileText, GitBranch, Layers3, LibraryBig, Link2, Plus, Search, Users } from "lucide-react";
import DirectionalTabPanel from "../../components/Transitions/DirectionalTabPanel";

type Kind = "Quiz" | "Assignment" | "Flashcard";
type Tab = "roadmaps" | "library" | "editor" | "class";
type Attachment = { id: string; assetId: string; nodeId: string | null };
type Roadmap = { id: string; name: string; draftNodes: string[]; draft: Attachment[]; publishedNodes: string[] | null; published: Attachment[]; source?: string; publishCount: number };
type Asset = { id: string; kind: Kind; title: string; body: string; published: boolean };
type Allocation = { id: string; className: string; roadmapId: string; placements: Attachment[] };

const uid = () => Math.random().toString(36).slice(2, 10);
const initialAssets: Asset[] = [
  { id: "q1", kind: "Quiz", title: "Kiểm tra nền tảng HTML", body: "10 câu hỏi về thẻ, cấu trúc trang và semantic HTML.", published: true },
  { id: "a1", kind: "Assignment", title: "Xây dựng trang giới thiệu", body: "Tạo một trang giới thiệu cá nhân bằng HTML và CSS.", published: true },
  { id: "f1", kind: "Flashcard", title: "Thuật ngữ HTML", body: "12 thẻ ghi nhớ về cấu trúc tài liệu HTML.", published: true },
  { id: "q2", kind: "Quiz", title: "CSS Layout thực hành", body: "8 câu hỏi về Flexbox và Grid.", published: false },
];
const initialRoadmaps: Roadmap[] = [
  { id: "r1", name: "Frontend căn bản", draftNodes: ["HTML cơ bản", "CSS Layout", "JavaScript nhập môn"], draft: [{ id: "d1", assetId: "q1", nodeId: "HTML cơ bản" }, { id: "d2", assetId: "f1", nodeId: null }], publishedNodes: ["HTML cơ bản", "CSS Layout"], published: [{ id: "p1", assetId: "q1", nodeId: "HTML cơ bản" }], publishCount: 2 },
  { id: "r2", name: "Frontend cho người mới", draftNodes: ["HTML cơ bản", "CSS Layout"], draft: [{ id: "d3", assetId: "q1", nodeId: "HTML cơ bản" }], publishedNodes: null, published: [], source: "Frontend căn bản · Published hiện hành", publishCount: 0 },
];
const initialAllocations: Allocation[] = [
  { id: "c1", className: "Lớp FE-01", roadmapId: "r1", placements: [{ id: "cp1", assetId: "a1", nodeId: "CSS Layout" }] },
  { id: "c2", className: "Lớp FE-02", roadmapId: "r1", placements: [] },
];

const button = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} bg-blue-600 text-white hover:bg-blue-700`;
const secondary = `${button} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`;
const input = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

export default function RoadmapContentDemoPage() {
  const [tab, setTab] = useState<Tab>("roadmaps");
  const [roadmaps, setRoadmaps] = useState(initialRoadmaps);
  const [assets, setAssets] = useState(initialAssets);
  const [allocations, setAllocations] = useState(initialAllocations);
  const [roadmapId, setRoadmapId] = useState("r1");
  const [allocationId, setAllocationId] = useState("c1");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind>("Quiz");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [assetId, setAssetId] = useState("q2");
  const [copyName, setCopyName] = useState("");
  const [copySource, setCopySource] = useState("published");

  const roadmap = roadmaps.find((item) => item.id === roadmapId) ?? roadmaps[0];
  const allocation = allocations.find((item) => item.id === allocationId) ?? allocations[0];
  const classRoadmap = roadmaps.find((item) => item.id === allocation.roadmapId) ?? roadmaps[0];
  const visibleAssets = useMemo(() => assets.filter((item) => `${item.title} ${item.kind}`.toLowerCase().includes(search.toLowerCase())), [assets, search]);
  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 4500); };

  const createAsset = (copy = false) => {
    const newAsset: Asset = { id: uid(), kind, title: title.trim(), body: body.trim(), published: false };
    setAssets((items) => [...items, newAsset]);
    setTitle(""); setBody("");
    flash(copy ? "Đã tạo bản sao độc lập trong thư viện. Tài nguyên nguồn và kết quả cũ được giữ nguyên." : "Đã tạo tài nguyên trong thư viện để tái sử dụng.");
    return newAsset;
  };

  const attach = (where: "draft" | "published" | "class", nextAssetId = assetId) => {
    const placement: Attachment = { id: uid(), assetId: nextAssetId, nodeId: nodeId || null };
    if (where === "class") {
      setAllocations((items) => items.map((item) => item.id === allocation.id ? { ...item, placements: [...item.placements, placement] } : item));
      flash(`Đã thêm nội dung riêng vào ${allocation.className}; các lớp khác không bị ảnh hưởng.`);
      return;
    }
    setRoadmaps((items) => items.map((item) => item.id === roadmap.id
      ? where === "draft" ? { ...item, draft: [...item.draft, placement] } : { ...item, published: [...item.published, placement], publishCount: item.publishCount + 1 }
      : item));
    flash(where === "draft" ? "Đã gắn nội dung vào Draft. Học sinh vẫn dùng Published hiện hành." : "Đã cập nhật Published hiện hành; mọi allocation của roadmap đọc nội dung mới.");
  };

  const publish = () => {
    if (!roadmap.draftNodes.length) return flash("Thêm ít nhất một node trước khi Publish.");
    setRoadmaps((items) => items.map((item) => item.id === roadmap.id ? { ...item, publishedNodes: [...item.draftNodes], published: [...item.draft], publishCount: item.publishCount + 1 } : item));
    flash("Đã thay Published hiện hành. Các lớp được giao roadmap này sẽ thấy thay đổi ở lần mở tiếp theo.");
  };

  const duplicateRoadmap = () => {
    if (!copyName.trim()) return;
    const sourceNodes = copySource === "draft" ? roadmap.draftNodes : roadmap.publishedNodes ?? roadmap.draftNodes;
    const sourceAttachments = copySource === "draft" ? roadmap.draft : roadmap.published;
    const cloned: Roadmap = {
      id: uid(), name: copyName.trim(), draftNodes: [...sourceNodes],
      draft: sourceAttachments.map((item) => ({ ...item, id: uid() })),
      publishedNodes: null, published: [], source: `${roadmap.name} · ${copySource === "draft" ? "Draft đã lưu" : "Published hiện hành"}`, publishCount: 0,
    };
    setRoadmaps((items) => [...items, cloned]); setRoadmapId(cloned.id); setCopyName(""); setTab("editor");
    flash("Đã tạo roadmap mới với Draft riêng; allocation và kết quả học không được sao chép.");
  };

  const addNode = () => {
    const value = title.trim(); if (!value || roadmap.draftNodes.includes(value)) return;
    setRoadmaps((items) => items.map((item) => item.id === roadmap.id ? { ...item, draftNodes: [...item.draftNodes, value] } : item)); setTitle("");
  };

  const tabs: { id: Tab; label: string; icon: typeof Layers3 }[] = [
    { id: "roadmaps", label: "Roadmaps", icon: Layers3 }, { id: "library", label: "Thư viện nội dung", icon: LibraryBig },
    { id: "editor", label: "Roadmap Editor", icon: GitBranch }, { id: "class", label: "Theo lớp", icon: Users },
  ];

  return <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
    <div className="mx-auto flex min-h-screen max-w-[1500px] flex-col lg:flex-row">
      <aside className="w-full shrink-0 border-b border-gray-200 bg-white lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <div className="border-b border-gray-100 px-6 py-6"><p className="text-lg font-black tracking-tight">StudyMap</p><p className="text-xs text-gray-500">Roadmap content · Demo</p></div>
        <nav aria-label="Điều hướng demo" className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-4">{tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`flex min-w-max items-center gap-3 rounded-xl px-3 py-3 text-left text-sm ${tab === id ? "bg-blue-50 font-bold text-blue-700" : "text-gray-600 hover:bg-gray-50"}`}><Icon size={18} />{label}</button>)}</nav>
        <p className="hidden px-5 pt-6 text-xs leading-relaxed text-gray-500 lg:block">Mock data chỉ lưu trong phiên trình duyệt. Tải lại trang để khởi động lại demo.</p>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-7 lg:px-10 lg:py-9">
        <header className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-700">Interactive prototype</p><h1 className="text-2xl font-black sm:text-3xl">{tabs.find((item) => item.id === tab)?.label}</h1><p className="mt-2 max-w-3xl text-sm text-gray-600">Một roadmap có một Draft và một Published hiện hành. Allocation chỉ xác định lớp dùng roadmap; Publish cập nhật nội dung chung cho mọi lớp.</p></div><span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">Mock data · Không gọi API</span></header>
        {notice && <div role="status" className="mb-6 flex items-start gap-2 rounded-xl border border-green-100 bg-green-50 p-4 text-sm font-semibold text-green-700"><Check size={18} />{notice}</div>}

        <DirectionalTabPanel activeIndex={tabs.findIndex((item) => item.id === tab)}>
        {tab === "roadmaps" && <div className="space-y-5"><div className="grid gap-4 md:grid-cols-3"><Stat value={roadmaps.length} label="Roadmap độc lập" icon={Layers3} /><Stat value={roadmaps.filter((item) => item.publishedNodes).length} label="Có Published hiện hành" icon={BookOpen} /><Stat value={allocations.length} label="Allocation lớp" icon={Users} /></div><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Roadmaps của giáo viên</h2><div className="flex flex-wrap gap-2"><select aria-label="Nguồn nhân bản" className={`${input} w-auto`} value={copySource} onChange={(event) => setCopySource(event.target.value)}><option value="published">Published hiện hành</option><option value="draft">Draft đã lưu</option></select><input aria-label="Tên roadmap mới" className={`${input} w-56`} placeholder="Tên roadmap mới" value={copyName} onChange={(event) => setCopyName(event.target.value)} /><button className={primary} disabled={!copyName.trim()} onClick={duplicateRoadmap}><Copy size={16} /> Nhân bản thành roadmap</button></div></div><div className="grid gap-4 md:grid-cols-2">{roadmaps.map((item) => <article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{item.publishedNodes ? "Published hiện hành" : "Chưa Publish"}</span><span className="text-xs text-gray-500">{item.publishCount} lần Publish</span></div><h3 className="mt-4 text-lg font-extrabold">{item.name}</h3><p className="mt-1 text-xs text-gray-500">{item.source ?? "Roadmap gốc"}</p><div className="mt-4 flex flex-wrap gap-2"><Pill>{item.draftNodes.length} node trong Draft</Pill><Pill>{item.draft.length} attachment Draft</Pill><Pill>{allocations.filter((entry) => entry.roadmapId === item.id).length} lớp được giao</Pill></div><div className="mt-5 flex gap-2 border-t border-gray-100 pt-4"><button className={secondary} onClick={() => { setRoadmapId(item.id); setTab("editor"); }}>Mở Draft / Published <ArrowRight size={15} /></button></div></article>)}</div></div>}

        {tab === "library" && <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Thư viện Quiz, Assignment và Flashcard</h2><p className="text-sm text-gray-500">Sửa tài nguyên bằng cách tạo bản sao độc lập, rồi gắn bản sao vào Published hoặc allocation.</p></div><div className="flex gap-2"><select aria-label="Loại tài nguyên mới" className={`${input} w-auto`} value={kind} onChange={(event) => setKind(event.target.value as Kind)}><option>Quiz</option><option>Assignment</option><option>Flashcard</option></select><input aria-label="Tên tài nguyên mới" className={`${input} w-56`} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Tên tài nguyên" /><button className={primary} disabled={!title.trim()} onClick={() => createAsset()}><Plus size={16} /> Tạo</button></div></div><label className="block max-w-md"><span className="sr-only">Tìm tài nguyên</span><span className="relative block"><Search size={16} className="absolute left-3 top-3 text-gray-400" /><input className={`${input} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên hoặc loại..." /></span></label><div className="grid gap-4 md:grid-cols-2">{visibleAssets.map((item) => <article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><Pill>{item.kind}</Pill><Pill tone={item.published ? "green" : "amber"}>{item.published ? "Đã dùng trong Published" : "Đang soạn"}</Pill></div><h3 className="mt-3 font-extrabold">{item.title}</h3><p className="mt-2 text-sm text-gray-600">{item.body || "Chưa có mô tả."}</p><div className="mt-4 flex flex-wrap gap-2"><button className={secondary} onClick={() => { setAssetId(item.id); setTitle(`${item.title} (bản sao)`); setBody(item.body); setKind(item.kind); }}><Copy size={15} /> Chuẩn bị bản sao để chỉnh</button><button className={secondary} onClick={() => { setAssetId(item.id); setTab("editor"); flash(`Đã chọn ${item.title}; chọn “Gắn vào Draft” để sử dụng.`); }}><Link2 size={15} /> Dùng trong roadmap</button></div></article>)}</div></div>}

        {tab === "editor" && <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><label className="block max-w-md"><span className="mb-1 block text-xs font-bold uppercase text-gray-500">Roadmap đang chỉnh</span><select className={input} value={roadmap.id} onChange={(event) => setRoadmapId(event.target.value)}>{roadmaps.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button className={primary} disabled={!roadmap.draftNodes.length} onClick={publish}><Check size={16} /> Publish Draft</button></div><div className="grid gap-4 lg:grid-cols-2"><Panel title="Draft đang soạn" badge="Độc lập với Published"><p className="mb-3 text-sm text-gray-500">Autosave thay đổi ở đây không ảnh hưởng lớp cho đến khi Publish.</p><NodeList nodes={roadmap.draftNodes} /><div className="mt-4 flex gap-2"><input aria-label="Node mới" className={input} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Tên node mới" /><button className={secondary} disabled={!title.trim()} onClick={addNode}><Plus size={15} /> Node</button></div><h3 className="mb-2 mt-5 font-bold">Nội dung gắn trong Draft</h3><AttachmentList attachments={roadmap.draft} assets={assets} /><div className="mt-4 grid gap-2 sm:grid-cols-2"><select aria-label="Chọn tài nguyên cho Draft" className={input} value={assetId} onChange={(event) => setAssetId(event.target.value)}>{assets.map((item) => <option key={item.id} value={item.id}>{item.kind} · {item.title}</option>)}</select><select aria-label="Node gắn vào Draft" className={input} value={nodeId} onChange={(event) => setNodeId(event.target.value)}><option value="">Đầu roadmap</option>{roadmap.draftNodes.map((node) => <option key={node}>{node}</option>)}</select><button className={secondary} onClick={() => attach("draft")}><Link2 size={15} /> Gắn vào Draft</button></div></Panel><Panel title="Published hiện hành" badge={roadmap.publishedNodes ? "Học sinh đang dùng" : "Chưa Publish"}><p className="mb-3 text-sm text-gray-500">Không có version picker. Mọi allocation của roadmap đọc trạng thái Published hiện tại.</p>{roadmap.publishedNodes ? <><NodeList nodes={roadmap.publishedNodes} /><h3 className="mb-2 mt-5 font-bold">Nội dung chung</h3><AttachmentList attachments={roadmap.published} assets={assets} /><div className="mt-4 grid gap-2 sm:grid-cols-2"><select aria-label="Chọn tài nguyên cho Published" className={input} value={assetId} onChange={(event) => setAssetId(event.target.value)}>{assets.map((item) => <option key={item.id} value={item.id}>{item.kind} · {item.title}</option>)}</select><select aria-label="Node gắn vào Published" className={input} value={nodeId} onChange={(event) => setNodeId(event.target.value)}><option value="">Đầu roadmap</option>{roadmap.publishedNodes.map((node) => <option key={node}>{node}</option>)}</select><button className={secondary} onClick={() => attach("published")}><Link2 size={15} /> Gắn vào Published</button></div></> : <Empty text="Roadmap này chưa có Published. Publish Draft để giao cho lớp." />}</Panel></div><p className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">Publish thay Published hiện hành. Bài làm cũ giữ snapshot và lịch sử; học sinh nhận thông báo cập nhật, còn yêu cầu làm lại chỉ tạo khi giáo viên chọn rõ trong luồng phù hợp.</p></div>}

        {tab === "class" && <div className="space-y-5"><label className="block max-w-md"><span className="mb-1 block text-xs font-bold uppercase text-gray-500">Lớp đang xem</span><select aria-label="Lớp đang xem" className={input} value={allocation.id} onChange={(event) => setAllocationId(event.target.value)}>{allocations.map((item) => <option key={item.id} value={item.id}>{item.className}</option>)}</select></label><div className="rounded-2xl border border-gray-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-green-700">Allocation · {allocation.className}</p><h2 className="mt-2 text-xl font-extrabold">{classRoadmap.name}</h2><p className="mt-1 text-sm text-gray-500">Lớp dùng Published hiện hành của roadmap này; allocation không ghim version.</p></div><div className="grid gap-5 xl:grid-cols-2"><Panel title="Nội dung chung" badge="Published hiện hành">{classRoadmap.publishedNodes ? <><NodeList nodes={classRoadmap.publishedNodes} /><AttachmentList attachments={classRoadmap.published} assets={assets} /></> : <Empty text="Roadmap chưa Publish." />}</Panel><Panel title="Bổ sung riêng cho lớp" badge="Chỉ allocation này"><p className="mb-3 text-sm text-gray-500">Thêm Quiz hoặc Assignment tại roadmap/node mà không thay Draft hay Published chung.</p><AttachmentList attachments={allocation.placements} assets={assets} /><div className="mt-4 grid gap-2"><select aria-label="Tài nguyên riêng lớp" className={input} value={assetId} onChange={(event) => setAssetId(event.target.value)}>{assets.filter((item) => item.kind !== "Flashcard").map((item) => <option key={item.id} value={item.id}>{item.kind} · {item.title}</option>)}</select><select aria-label="Node riêng lớp" className={input} value={nodeId} onChange={(event) => setNodeId(event.target.value)}><option value="">Đầu roadmap</option>{(classRoadmap.publishedNodes ?? []).map((node) => <option key={node}>{node}</option>)}</select><button className={primary} onClick={() => attach("class")}><Plus size={15} /> Thêm cho lớp này</button></div></Panel></div></div>}
        </DirectionalTabPanel>
      </main>
    </div>
  </div>;
}

function Pill({ children, tone = "blue" }: { children: React.ReactNode; tone?: "blue" | "green" | "amber" }) {
  const color = tone === "green" ? "bg-green-50 text-green-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${color}`}>{children}</span>;
}
function Stat({ value, label, icon: Icon }: { value: number; label: string; icon: typeof Layers3 }) { return <div className="rounded-2xl border border-gray-200 bg-white p-5"><Icon size={19} className="mb-3 text-blue-600" /><p className="text-2xl font-black">{value}</p><p className="mt-1 text-sm text-gray-500">{label}</p></div>; }
function Panel({ title, badge, children }: { title: string; badge: string; children: React.ReactNode }) { return <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{title}</h2><Pill>{badge}</Pill></div>{children}</section>; }
function NodeList({ nodes }: { nodes: string[] }) { return <ol className="space-y-2">{nodes.map((node, index) => <li key={`${node}-${index}`} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm"><span className="font-bold text-blue-700">{index + 1}.</span>{node}</li>)}</ol>; }
function AttachmentList({ attachments, assets }: { attachments: Attachment[]; assets: Asset[] }) { return <div className="mt-3 space-y-2">{attachments.map((item) => { const content = assets.find((entry) => entry.id === item.assetId); return <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3"><span className="flex min-w-0 items-center gap-2"><FileText size={16} className="shrink-0 text-blue-600" /><span className="truncate text-sm font-semibold">{content?.title ?? "Tài nguyên"}</span></span><span className="shrink-0 text-xs text-gray-500">{item.nodeId ?? "Đầu roadmap"}</span></div>; })}{attachments.length === 0 && <Empty text="Chưa gắn nội dung." />}</div>; }
function Empty({ text }: { text: string }) { return <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-5 text-center text-sm text-gray-500">{text}</p>; }
