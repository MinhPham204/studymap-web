import { useState } from "react";
import KnowledgeCheckDraftPanel from "../KnowledgeCheckDraftPanel";
import { createMemoryKnowledgeCheck } from "./memory-client";
import type { KnowledgeCheckErrorCode, KnowledgeCheckSource } from "../knowledge-check-draft";

export default function KnowledgeCheckDemo() {
  const [memory] = useState(createMemoryKnowledgeCheck);
  const [source, setSource] = useState(memory.draftSource);
  const [versions, setVersions] = useState<KnowledgeCheckSource[]>([]);
  const [message, setMessage] = useState("");
  const button = "rounded border border-[var(--border)] px-3 py-2";
  return <main className="mx-auto max-w-4xl space-y-4 p-4 text-[var(--foreground)]">
    <h1 className="text-2xl">StudyMap — kiểm thử giao diện B1</h1>
    <p>DEMO: dữ liệu giả trong bộ nhớ; không DB, đăng nhập hoặc AI provider. Reload trang sẽ xóa dữ liệu. Đây không phải kiểm chứng tích hợp thật.</p>
    <label>Nguồn <select aria-label="Nguồn demo" value={source.versionId ?? ""} onChange={(e) => {
      if (window.confirm("Đổi nguồn sẽ đóng các chỉnh sửa chưa lưu. Tiếp tục?")) setSource(versions.find((v) => v.versionId === e.target.value) ?? memory.draftSource());
    }}>
      <option value="">Current lesson (Draft)</option>
      {versions.map((v, index) => <option key={v.versionId} value={v.versionId!}>Published V{index + 1}</option>)}
    </select></label>
    <div className="flex flex-wrap gap-2">
      <button className={button} onClick={() => {
        if (!window.confirm("Xuất bản snapshot giả và đóng chỉnh sửa chưa lưu?")) return;
        const version = memory.publish(); setVersions((old) => [...old, version]); setSource(version);
      }}>Xuất bản snapshot giả</button>
      <button className={button} onClick={() => { memory.changeDraft(); setMessage("Draft đã đổi ở server giả. Bản Published vẫn giữ nguyên; thao tác với Draft cũ sẽ báo nguồn đổi."); }}>Giả lập nguồn Draft đổi</button>
      <button className={button} onClick={() => {
        if (window.confirm("Mở Draft mới sẽ đóng chỉnh sửa chưa lưu. Tiếp tục?")) setSource(memory.draftSource());
      }}>Mở Draft mới</button>
    </div>
    <label>Giả lập lỗi <select aria-label="Giả lập lỗi" onChange={(e) => memory.setFailure(e.target.value as KnowledgeCheckErrorCode | "")}>
      <option value="">Không có lỗi</option><option value="SOURCE_EMPTY">Nguồn rỗng</option>
      <option value="AI_TIMEOUT">AI timeout</option><option value="INVALID_AI_RESPONSE">AI sai schema</option>
      <option value="STORE_FAILED">Lỗi lưu</option><option value="FORBIDDEN">Mất quyền</option>
    </select></label>
    <p role="status">{message}</p>
    <p>Nguồn đang chọn: {source.kind} / {source.revision}</p>
    <KnowledgeCheckDraftPanel source={source} client={memory.client} contextKey="dev-fixture" />
  </main>;
}
