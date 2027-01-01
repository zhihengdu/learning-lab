import { planTransfer } from './transfer.js'

self.onmessage = ({ data }) => {
  try { self.postMessage({ plan: planTransfer(data.text, data.options) }) }
  catch (error) { self.postMessage({ error: error.message }) }
}
