
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "academies": {
                  Row: {
                    "address": string | null,"city": string | null,"created_at": string,"created_by": string | null,"email": string | null,"gstin": string | null,"id": string,"invoice_due_day": number,"invoice_prefix": string,"makeup_credit_validity_days": number,"name": string,"next_invoice_seq": number,"phone": string | null,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"invoice_due_day"?: number,"invoice_prefix"?: string,"makeup_credit_validity_days"?: number,"name": string,"next_invoice_seq"?: number,"phone"?: string | null,"timezone"?: string
                  }
                  Update: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"invoice_due_day"?: number,"invoice_prefix"?: string,"makeup_credit_validity_days"?: number,"name"?: string,"next_invoice_seq"?: number,"phone"?: string | null,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"academy_members": {
                  Row: {
                    "academy_id": string,"created_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academy_members_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "academy_id": string,"id": string,"makeup_credit_id": string | null,"marked_at": string,"marked_by": string | null,"session_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"id"?: string,"makeup_credit_id"?: string | null,"marked_at"?: string,"marked_by"?: string | null,"session_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  Update: {
                    "academy_id"?: string,"id"?: string,"makeup_credit_id"?: string | null,"marked_at"?: string,"marked_by"?: string | null,"session_id"?: string,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_makeup_credit_fk"
      columns: ["makeup_credit_id"]
isOneToOne: false
      referencedRelation: "makeup_credits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "class_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"batch_slots": {
                  Row: {
                    "academy_id": string,"batch_id": string,"duration_min": number,"id": string,"start_time": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"batch_id": string,"duration_min": number,"id"?: string,"start_time": string,"weekday": number
                  }
                  Update: {
                    "academy_id"?: string,"batch_id"?: string,"duration_min"?: number,"id"?: string,"start_time"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "batch_slots_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_slots_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    }
                  ]
                },"batches": {
                  Row: {
                    "academy_id": string,"active": boolean,"capacity": number | null,"course_id": string,"created_at": string,"id": string,"kind": Database["public"]['Enums']["batch_kind"],"name": string,"room": string | null,"teacher_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"active"?: boolean,"capacity"?: number | null,"course_id": string,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["batch_kind"],"name": string,"room"?: string | null,"teacher_id"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"active"?: boolean,"capacity"?: number | null,"course_id"?: string,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["batch_kind"],"name"?: string,"room"?: string | null,"teacher_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "batches_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"class_sessions": {
                  Row: {
                    "academy_id": string,"batch_id": string,"created_at": string,"ends_at": string,"id": string,"notes": string | null,"slot_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["session_status"],"teacher_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"batch_id": string,"created_at"?: string,"ends_at": string,"id"?: string,"notes"?: string | null,"slot_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["session_status"],"teacher_id"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"batch_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"notes"?: string | null,"slot_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"teacher_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_sessions_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_sessions_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_sessions_slot_id_fkey"
      columns: ["slot_id"]
isOneToOne: false
      referencedRelation: "batch_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_sessions_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "academy_id": string,"created_at": string,"duration_min": number,"id": string,"instrument": string,"level": string | null,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"duration_min"?: number,"id"?: string,"instrument": string,"level"?: string | null,"name": string
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"duration_min"?: number,"id"?: string,"instrument"?: string,"level"?: string | null,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "academy_id": string,"batch_id": string,"created_at": string,"end_date": string | null,"fee_plan_id": string | null,"id": string,"start_date": string,"status": Database["public"]['Enums']["enrollment_status"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"batch_id": string,"created_at"?: string,"end_date"?: string | null,"fee_plan_id"?: string | null,"id"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id": string
                  }
                  Update: {
                    "academy_id"?: string,"batch_id"?: string,"created_at"?: string,"end_date"?: string | null,"fee_plan_id"?: string | null,"id"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_fee_plan_id_fkey"
      columns: ["fee_plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_plans": {
                  Row: {
                    "academy_id": string,"active": boolean,"amount_paise": number,"billing_cycle": Database["public"]['Enums']["billing_cycle"],"classes_per_cycle": number | null,"created_at": string,"gst_rate": number,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"active"?: boolean,"amount_paise": number,"billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"classes_per_cycle"?: number | null,"created_at"?: string,"gst_rate"?: number,"id"?: string,"name": string
                  }
                  Update: {
                    "academy_id"?: string,"active"?: boolean,"amount_paise"?: number,"billing_cycle"?: Database["public"]['Enums']["billing_cycle"],"classes_per_cycle"?: number | null,"created_at"?: string,"gst_rate"?: number,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_plans_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"guardians": {
                  Row: {
                    "academy_id": string,"consent_at": string | null,"created_at": string,"email": string | null,"id": string,"name": string,"phone": string | null,"relation": string | null,"whatsapp_opt_in": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"consent_at"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string,"phone"?: string | null,"relation"?: string | null,"whatsapp_opt_in"?: boolean
                  }
                  Update: {
                    "academy_id"?: string,"consent_at"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string,"phone"?: string | null,"relation"?: string | null,"whatsapp_opt_in"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "guardians_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "academy_id": string,"created_at": string,"description": string,"due_date": string,"enrollment_id": string | null,"id": string,"issue_date": string,"last_reminded_at": string | null,"number": string,"paid_paise": number,"payment_link_id": string | null,"payment_link_url": string | null,"period_end": string | null,"period_start": string | null,"status": Database["public"]['Enums']["invoice_status"],"student_id": string,"subtotal_paise": number,"tax_paise": number,"total_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"description": string,"due_date": string,"enrollment_id"?: string | null,"id"?: string,"issue_date"?: string,"last_reminded_at"?: string | null,"number": string,"paid_paise"?: number,"payment_link_id"?: string | null,"payment_link_url"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"student_id": string,"subtotal_paise": number,"tax_paise"?: number,"total_paise": number
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"description"?: string,"due_date"?: string,"enrollment_id"?: string | null,"id"?: string,"issue_date"?: string,"last_reminded_at"?: string | null,"number"?: string,"paid_paise"?: number,"payment_link_id"?: string | null,"payment_link_url"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"student_id"?: string,"subtotal_paise"?: number,"tax_paise"?: number,"total_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"makeup_credits": {
                  Row: {
                    "academy_id": string,"created_at": string,"expires_on": string,"id": string,"reason": string | null,"source_session_id": string | null,"status": Database["public"]['Enums']["credit_status"],"student_id": string,"used_session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"expires_on": string,"id"?: string,"reason"?: string | null,"source_session_id"?: string | null,"status"?: Database["public"]['Enums']["credit_status"],"student_id": string,"used_session_id"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"expires_on"?: string,"id"?: string,"reason"?: string | null,"source_session_id"?: string | null,"status"?: Database["public"]['Enums']["credit_status"],"student_id"?: string,"used_session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "makeup_credits_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "makeup_credits_source_session_id_fkey"
      columns: ["source_session_id"]
isOneToOne: false
      referencedRelation: "class_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "makeup_credits_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "makeup_credits_used_session_id_fkey"
      columns: ["used_session_id"]
isOneToOne: false
      referencedRelation: "class_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"message_log": {
                  Row: {
                    "academy_id": string,"channel": Database["public"]['Enums']["message_channel"],"created_at": string,"error": string | null,"id": string,"invoice_id": string | null,"payload": NonNullable<Json>,"provider_message_id": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["message_status"],"student_id": string | null,"template": string,"to_phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"error"?: string | null,"id"?: string,"invoice_id"?: string | null,"payload"?: NonNullable<Json>,"provider_message_id"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"template": string,"to_phone": string
                  }
                  Update: {
                    "academy_id"?: string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"error"?: string | null,"id"?: string,"invoice_id"?: string | null,"payload"?: NonNullable<Json>,"provider_message_id"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"template"?: string,"to_phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_log_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_log_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_log_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "academy_id": string,"amount_paise": number,"created_at": string,"id": string,"invoice_id": string,"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"paid_at": string,"provider_ref": string | null,"recorded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"amount_paise": number,"created_at"?: string,"id"?: string,"invoice_id": string,"method": Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_at"?: string,"provider_ref"?: string | null,"recorded_by"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"amount_paise"?: number,"created_at"?: string,"id"?: string,"invoice_id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"paid_at"?: string,"provider_ref"?: string | null,"recorded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "academy_id": string,"created_at": string,"dob": string | null,"email": string | null,"guardian_id": string | null,"id": string,"joined_on": string,"name": string,"notes": string | null,"phone": string | null,"status": Database["public"]['Enums']["student_status"],"whatsapp_opt_in": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"created_at"?: string,"dob"?: string | null,"email"?: string | null,"guardian_id"?: string | null,"id"?: string,"joined_on"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"whatsapp_opt_in"?: boolean
                  }
                  Update: {
                    "academy_id"?: string,"created_at"?: string,"dob"?: string | null,"email"?: string | null,"guardian_id"?: string | null,"id"?: string,"joined_on"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"whatsapp_opt_in"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "guardians"
      referencedColumns: ["id"]
    }
                  ]
                },"teachers": {
                  Row: {
                    "academy_id": string,"active": boolean,"created_at": string,"email": string | null,"id": string,"instruments": (string)[],"name": string,"phone": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academy_id": string,"active"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"instruments"?: (string)[],"name": string,"phone"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "academy_id"?: string,"active"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"instruments"?: (string)[],"name"?: string,"phone"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "teachers_academy_id_fkey"
      columns: ["academy_id"]
isOneToOne: false
      referencedRelation: "academies"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "app_has_role":
{ Args: { "p_academy": string,"p_roles": (Database["public"]['Enums']["member_role"])[] }; Returns: boolean
                           },
"app_is_member":
{ Args: { "p_academy": string }; Returns: boolean
                           },
"app_is_staff":
{ Args: { "p_academy": string }; Returns: boolean
                           },
"app_same_academy":
{ Args: { "p_academy": string,"p_id": string,"p_table": unknown }; Returns: boolean
                           },
"app_teaches_session":
{ Args: { "p_session": string }; Returns: boolean
                           },
"create_academy":
{ Args: { "p_city"?: string,"p_name": string,"p_phone"?: string }; Returns: string
                           },
"create_invoice":
{ Args: { "p_academy": string,"p_amount_paise": number,"p_description": string,"p_due_date": string,"p_gst_rate"?: number,"p_student": string }; Returns: string
                           },
"dashboard_stats":
{ Args: { "p_academy": string }; Returns: Json
                           },
"expire_makeup_credits":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"generate_invoices":
{ Args: { "p_academy": string,"p_month": string }; Returns: number
                           },
"generate_sessions":
{ Args: { "p_academy": string,"p_from": string,"p_to": string }; Returns: number
                           },
"next_invoice_number":
{ Args: { "p_academy": string }; Returns: string
                           }
          }
          Enums: {
            "attendance_status": "present"|"late"|"absent"|"excused","batch_kind": "group"|"one_on_one","billing_cycle": "monthly"|"quarterly"|"one_time","credit_status": "available"|"used"|"expired","enrollment_status": "active"|"paused"|"ended","invoice_status": "draft"|"issued"|"partially_paid"|"paid"|"void","member_role": "owner"|"admin"|"teacher","message_channel": "whatsapp"|"sms","message_status": "queued"|"sent"|"failed"|"skipped","payment_method": "upi"|"cash"|"card"|"bank_transfer"|"razorpay"|"other","session_status": "scheduled"|"completed"|"cancelled","student_status": "active"|"paused"|"left"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "attendance_status": ["present", "late", "absent", "excused"],"batch_kind": ["group", "one_on_one"],"billing_cycle": ["monthly", "quarterly", "one_time"],"credit_status": ["available", "used", "expired"],"enrollment_status": ["active", "paused", "ended"],"invoice_status": ["draft", "issued", "partially_paid", "paid", "void"],"member_role": ["owner", "admin", "teacher"],"message_channel": ["whatsapp", "sms"],"message_status": ["queued", "sent", "failed", "skipped"],"payment_method": ["upi", "cash", "card", "bank_transfer", "razorpay", "other"],"session_status": ["scheduled", "completed", "cancelled"],"student_status": ["active", "paused", "left"]
          }
        }
} as const
