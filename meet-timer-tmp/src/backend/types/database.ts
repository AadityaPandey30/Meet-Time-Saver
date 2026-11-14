// Hand-written representation of the Phase 2 schema. Regenerate with
//   supabase gen types typescript --project-id <id> > src/backend/types/database.ts
// once a project exists; the shape below is what the migrations create.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          display_name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          display_name?: string
        }
        Update: {
          display_name?: string
          email?: string
        }
      }
      meeting_sessions: {
        Row: {
          id: string
          title: string
          join_code: string
          created_by: string
          meet_url: string | null
          planned_duration: number
          status: Database['public']['Enums']['meeting_status']
          started_at: string | null
          paused_at: string | null
          accumulated_duration: number
          current_agenda_item_id: string | null
          state_version: number
          scheduled_at: string | null
          created_at: string
          updated_at: string
          ended_at: string | null
        }
        Insert: {
          id?: string
          title: string
          join_code: string
          created_by: string
          meet_url?: string | null
          planned_duration: number
          status?: Database['public']['Enums']['meeting_status']
          scheduled_at?: string | null
        }
        Update: {
          title?: string
          meet_url?: string | null
          planned_duration?: number
          status?: Database['public']['Enums']['meeting_status']
          started_at?: string | null
          paused_at?: string | null
          accumulated_duration?: number
          current_agenda_item_id?: string | null
          state_version?: number
          ended_at?: string | null
        }
      }
      meeting_participants: {
        Row: {
          id: string
          meeting_id: string
          user_id: string
          role: Database['public']['Enums']['participant_role']
          joined_at: string
          last_seen_at: string
          left_at: string | null
        }
        Insert: {
          id?: string
          meeting_id: string
          user_id: string
          role?: Database['public']['Enums']['participant_role']
        }
        Update: {
          last_seen_at?: string
          left_at?: string | null
          role?: Database['public']['Enums']['participant_role']
        }
      }
      agenda_items: {
        Row: {
          id: string
          meeting_id: string
          title: string
          description: string | null
          allocated_duration: number
          actual_duration: number
          status: Database['public']['Enums']['agenda_item_status']
          position: number
          is_unplanned: boolean
          started_at: string | null
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          meeting_id: string
          title: string
          description?: string | null
          allocated_duration?: number
          status?: Database['public']['Enums']['agenda_item_status']
          position?: number
          is_unplanned?: boolean
        }
        Update: {
          title?: string
          description?: string | null
          allocated_duration?: number
          actual_duration?: number
          status?: Database['public']['Enums']['agenda_item_status']
          position?: number
          started_at?: string | null
          completed_at?: string | null
        }
      }
      parking_lot_items: {
        Row: {
          id: string
          meeting_id: string
          title: string
          description: string | null
          status: Database['public']['Enums']['parking_item_status']
          agenda_item_id: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          meeting_id: string
          title: string
          description?: string | null
          status?: Database['public']['Enums']['parking_item_status']
          agenda_item_id?: string | null
          created_by?: string | null
        }
        Update: {
          title?: string
          description?: string | null
          status?: Database['public']['Enums']['parking_item_status']
          agenda_item_id?: string | null
        }
      }
      meeting_records: {
        Row: {
          id: string
          meeting_id: string
          title: string
          description: string | null
          agenda_item_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          meeting_id: string
          title: string
          description?: string | null
          agenda_item_id?: string | null
        }
        Update: {
          title?: string
          description?: string | null
          agenda_item_id?: string | null
        }
      }
      action_items: {
        Row: {
          id: string
          meeting_id: string
          title: string
          description: string | null
          assignee_name: string
          assignee_user_id: string | null
          due_date: string | null
          status: Database['public']['Enums']['action_item_status']
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          meeting_id: string
          title: string
          description?: string | null
          assignee_name: string
          assignee_user_id?: string | null
          due_date?: string | null
          status?: Database['public']['Enums']['action_item_status']
        }
        Update: {
          title?: string
          description?: string | null
          assignee_name?: string
          assignee_user_id?: string | null
          due_date?: string | null
          status?: Database['public']['Enums']['action_item_status']
        }
      }
      meeting_events: {
        Row: {
          seq: number
          meeting_id: string
          state_version: number
          event_type: string
          actor_id: string | null
          payload: Json
          created_at: string
        }
        Insert: {
          seq?: number
          meeting_id: string
          state_version: number
          event_type: string
          actor_id?: string | null
          payload?: Json
        }
        Update: {
          // Append-only audit table: deliberately no mutable columns.
          seq?: never
        }
      }
    }
    Views: Record<string, never>
    Functions: {
      create_meeting: {
        Args: {
          p_title: string
          p_planned_duration: number
          p_meet_url?: string | null
          p_scheduled_at?: string | null
          p_agenda?: Json
        }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      join_meeting_by_code: {
        Args: { p_join_code: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      start_meeting: {
        Args: { p_meeting_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      pause_meeting: {
        Args: { p_meeting_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      resume_meeting: {
        Args: { p_meeting_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      end_meeting: {
        Args: { p_meeting_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      start_agenda_item: {
        Args: { p_meeting_id: string; p_agenda_item_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      complete_agenda_item: {
        Args: { p_meeting_id: string; p_agenda_item_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      skip_agenda_item: {
        Args: { p_meeting_id: string; p_agenda_item_id: string }
        Returns: Database['public']['Tables']['meeting_sessions']['Row']
      }
      reorder_agenda: {
        Args: { p_meeting_id: string; p_ordered_ids: string[] }
        Returns: undefined
      }
      bump_meeting_state: {
        Args: { p_meeting_id: string; p_event_type: string; p_payload?: Json }
        Returns: number
      }
      is_meeting_member: {
        Args: { p_meeting_id: string }
        Returns: boolean
      }
      is_meeting_organizer: {
        Args: { p_meeting_id: string }
        Returns: boolean
      }
    }
    Enums: {
      meeting_status: 'upcoming' | 'active' | 'paused' | 'completed'
      agenda_item_status: 'pending' | 'active' | 'paused' | 'completed' | 'skipped'
      parking_item_status: 'pending' | 'added_to_agenda' | 'deferred' | 'resolved' | 'discarded'
      action_item_status: 'pending' | 'in_progress' | 'completed'
      participant_role: 'organizer' | 'participant'
    }
  }
}
