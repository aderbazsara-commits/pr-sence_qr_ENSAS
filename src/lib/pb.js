import PocketBase from 'pocketbase'
import { entetesAppareil } from './device.js'

export const pb = new PocketBase(typeof window !== 'undefined' ? window.location.origin : '')

pb.beforeSend = function (url, options) {
  const devHeaders = entetesAppareil()
  if (Object.keys(devHeaders).length > 0) {
    options.headers = {
      ...(options.headers || {}),
      ...devHeaders,
    }
  }
  return { url, options }
}

pb.autoCancellation(false)
