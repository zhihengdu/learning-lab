import { parseQrPayload, KIND_PLAIN, KIND_QRT } from './protocol.js'
import { ACCEPT_ADDED, ACCEPT_OTHER_TASK, ACCEPT_DUPLICATE } from './session.js'
import { protocolError } from './self-test.js'

export const PLAIN_TEXT = 'PLAIN_TEXT'
export const PROTOCOL_RECEIVING = 'PROTOCOL_RECEIVING'
export const PROTOCOL_DECODING = 'PROTOCOL_DECODING'
export const PROTOCOL_COMPLETE = 'PROTOCOL_COMPLETE'
export const PROTOCOL_ERROR = 'PROTOCOL_ERROR'
export const UNSUPPORTED_PROTOCOL = 'UNSUPPORTED_PROTOCOL'
export const isReceiveError = state => [PROTOCOL_ERROR, UNSUPPORTED_PROTOCOL].includes(state)

// The only application-level receiving entry, used after either pixel decoder.
// Wire text never doubles as a fallback result. The session owns assembly and
// delegates all QRT decompression to the existing shared protocol.
export class ReceiveController {
  constructor(session) { this.session = session; this.last = null }
  clear() { this.last = null }
  receive(rawScanText, { source, singlePlain = false } = {}) {
    const parsed = parseQrPayload(rawScanText)
    const protocol = parsed.kind !== KIND_PLAIN
    let accepted, result, taskId = null, acceptance
    if (!protocol && singlePlain && source === 'camera') {
      accepted = true
      result = { ok: true, text: rawScanText, bytes: new TextEncoder().encode(rawScanText) }
      acceptance = { status: ACCEPT_ADDED }
    } else {
      acceptance = this.session.accept(rawScanText)
      accepted = [ACCEPT_ADDED, ACCEPT_OTHER_TASK, ACCEPT_DUPLICATE].includes(acceptance.status)
      taskId = accepted ? acceptance.taskId : null
      result = taskId ? this.session.getResult(taskId) : { ok: false, error: acceptance.reason || parsed.error }
    }
    // Imported plain images also seed the legacy continuous task, so changing
    // modes retains its first fragment. Single mode nevertheless displays only
    // this QR's text, not the accumulated legacy task's concatenated result.
    if (!protocol && singlePlain && accepted) {
      result = { ok: true, text: rawScanText, bytes: new TextEncoder().encode(rawScanText) }
    }
    const progress = taskId ? this.session.getProgress(taskId) : null
    const error = parsed.error || (!accepted ? acceptance.reason : progress?.complete && !result.ok ? result.error : null)
    const state = error ? (/不支持.*版本/.test(error) ? UNSUPPORTED_PROTOCOL : PROTOCOL_ERROR)
      : !protocol ? PLAIN_TEXT : result.ok ? PROTOCOL_COMPLETE : PROTOCOL_RECEIVING
    this.last = {
      rawScanText, parsed, protocol, source, taskId, acceptance, accepted,
      state, complete: accepted && result.ok, decodedText: accepted && result.ok ? result.text : null,
      result, error: error ? protocolError(error) : null,
      total: protocol ? parsed.frame?.total ?? null : 1, received: progress?.received ?? (accepted ? 1 : 0),
      validation: result.validation || null,
      transitions: protocol && progress?.complete && accepted ? [PROTOCOL_RECEIVING, PROTOCOL_DECODING, state] : [state],
    }
    return this.last
  }
  diagnostics() {
    const r = this.last
    if (!r) return { state: null, source: null, resultFromCompletedTask: false }
    return { state: r.state, source: r.source, protocol: r.parsed.kind === KIND_QRT ? 'QRT/1' : r.protocol ? 'JSON/GZIP' : 'plain',
      protocolRecognized: r.protocol, compression: r.protocol ? r.parsed.frame?.compression || (r.parsed.kind === KIND_QRT ? null : 'gzip') : null,
      total: r.total, received: r.received, decoded: r.complete, resultFromCompletedTask: r.complete,
      ...r.validation, error: r.error, transitions: r.transitions }
  }
}
