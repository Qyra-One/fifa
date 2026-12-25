import { strandData, StrandInput } from './strands';
const w = self as unknown as { onmessage: (e: MessageEvent<{ id: number; I: StrandInput }>) => void; postMessage(m: unknown, t: Transferable[]): void };
w.onmessage = e => { const d = strandData(e.data.I); w.postMessage({ id: e.data.id, d }, [d.pos.buffer, d.tan.buffer, d.aux.buffer, d.si.buffer, d.sw.buffer, d.ind.buffer] as Transferable[]); };
