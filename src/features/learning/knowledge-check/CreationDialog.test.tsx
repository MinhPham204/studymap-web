import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CreationDialog from "./CreationDialog";
afterEach(cleanup);
it("traps Tab, handles Escape, locks scroll and restores focus",()=>{
 const opener=document.createElement("button"); document.body.append(opener);opener.focus(); const close=vi.fn();
 const view=render(<CreationDialog title="Test" onClose={close}><button>First</button><button>Last</button></CreationDialog>);
 fireEvent.keyDown(document,{key:"Tab"});expect(document.activeElement).toBe(screen.getByText("First"));
 fireEvent.keyDown(document,{key:"Tab",shiftKey:true});expect(document.activeElement).toBe(screen.getByText("Last"));
 fireEvent.keyDown(document,{key:"Escape"});expect(close).toHaveBeenCalledOnce();
 expect(document.body.style.overflow).toBe("hidden");view.unmount();expect(document.activeElement).toBe(opener);expect(document.body.style.overflow).not.toBe("hidden");opener.remove();
});
