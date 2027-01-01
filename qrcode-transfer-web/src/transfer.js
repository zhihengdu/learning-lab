import pako from 'pako'
import QRCode from 'qrcode'
import { createProtocol } from '../../qrcode-web-shared/protocol.js'
import { createPlanner } from '../../qrcode-web-shared/planner.js'

export const protocol = createProtocol(pako)
export const planTransfer = createPlanner(QRCode, protocol)
