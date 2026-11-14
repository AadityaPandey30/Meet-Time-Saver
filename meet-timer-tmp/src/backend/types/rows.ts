import type { Database } from './database'

type Tables = Database['public']['Tables']

export type MeetingSessionRow = Tables['meeting_sessions']['Row']
export type AgendaItemRow = Tables['agenda_items']['Row']
export type ParkingItemRow = Tables['parking_lot_items']['Row']
export type MeetingRecordRow = Tables['meeting_records']['Row']
export type ActionItemRow = Tables['action_items']['Row']
export type ParticipantRow = Tables['meeting_participants']['Row']
export type MeetingEventRow = Tables['meeting_events']['Row']

export type MeetingStatus = Database['public']['Enums']['meeting_status']
export type AgendaItemStatus = Database['public']['Enums']['agenda_item_status']
export type ParkingStatus = Database['public']['Enums']['parking_item_status']
export type ActionStatus = Database['public']['Enums']['action_item_status']
export type ParticipantRole = Database['public']['Enums']['participant_role']
