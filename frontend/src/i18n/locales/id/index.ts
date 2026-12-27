import type { TranslationSchema } from '../en/index'
import { login } from './auth'
import { calendar } from './calendar'
import { commandPalette } from './command'
import { common } from './common'
import { dashboard, focus } from './dashboard'
import { errors } from './errors'
import { landing } from './landing'
import { mcp } from './mcp'
import { nav } from './nav'
import { convertModal, noteDetail, noteModal, notes } from './notes'
import { projects } from './projects'
import { reminders } from './reminders'
import { settings } from './settings'
import { recurring, taskDrawer, taskModal, tasks } from './tasks'

export const id: TranslationSchema = {
  common,
  nav,
  landing,
  dashboard,
  focus,
  tasks,
  taskModal,
  taskDrawer,
  recurring,
  projects,
  reminders,
  calendar,
  notes,
  noteModal,
  noteDetail,
  convertModal,
  mcp,
  commandPalette,
  login,
  settings,
  errors
}

export default id
