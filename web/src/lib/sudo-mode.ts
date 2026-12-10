/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { api } from './api'
import { authResult } from './secure-verification'

const STORAGE_KEY = 'newapi:sudo:v1'

type SudoState = { token: string; expiresAt: number }

let state: SudoState | null = null
let loaded = false
const listeners = new Set<(active: boolean) => void>()

function load() {
  if (loaded) return
  loaded = true
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as SudoState
    if (parsed?.token && parsed.expiresAt * 1000 > Date.now()) state = parsed
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    state = null
  }
}

function persist() {
  try {
    if (state) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 隐私模式下不可写，内存态仍然有效
  }
}

function emit() {
  const active = isSudoActive()
  listeners.forEach((fn) => fn(active))
}

/** 当前是否处于 sudo 免验证期 */
export function isSudoActive(): boolean {
  load()
  if (!state) return false
  if (state.expiresAt * 1000 <= Date.now()) {
    state = null
    persist()
    return false
  }
  return true
}

/** 剩余秒数，未激活返回 0 */
export function sudoRemainingSeconds(): number {
  if (!isSudoActive() || !state) return 0
  return Math.max(0, Math.round(state.expiresAt - Date.now() / 1000))
}

/** 拿当前令牌，过期自动清理 */
export function getSudoToken(): string | null {
  return isSudoActive() && state ? state.token : null
}

export function onSudoChange(fn: (active: boolean) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** 用密码解锁 sudo 模式 */
export async function unlockSudo(fields: {
  password?: string
  password_encrypted?: string
  encryption_key_id?: string
}): Promise<{ expiresAt: number; ttl: number }> {
  const data = await authResult<{ sudo_token: string; expires_at: number; ttl: number }>(
    api.post('/api/user/sudo/unlock', fields, {
      skipErrorHandler: true,
      skipBusinessError: true,
    })
  )
  state = { token: data.sudo_token, expiresAt: data.expires_at }
  persist()
  emit()
  return { expiresAt: data.expires_at, ttl: data.ttl }
}

/** 立即退出 sudo 模式 */
export async function lockSudo(): Promise<void> {
  const token = state?.token
  state = null
  persist()
  emit()
  if (!token) return
  try {
    await api.post('/api/user/sudo/lock', { sudo_token: token }, { skipErrorHandler: true })
  } catch {
    // 本地已清除，服务端令牌会自然过期
  }
}

/** 退出登录或切换账号时清空本地 sudo 状态 */
export function resetSudoState(): void {
  state = null
  persist()
  emit()
}

/** 校验服务端状态，用于页面恢复时对表 */
export async function syncSudo(): Promise<void> {
  const token = getSudoToken()
  if (!token) return
  try {
    const data = await authResult<{ active: boolean; expires_at?: number }>(
      api.get('/api/user/sudo/status', {
        headers: { 'X-Sudo-Token': token },
        skipErrorHandler: true,
        skipBusinessError: true,
        disableDuplicate: true,
      })
    )
    if (!data.active) {
      state = null
      persist()
      emit()
    }
  } catch {
    state = null
    persist()
    emit()
  }
}
