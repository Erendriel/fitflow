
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
            "exercises": {
                  Row: {
                    "category": Database["public"]['Enums']["exercise_category"],"created_at": string,"default_reps": number | null,"default_seconds": number | null,"description": string,"difficulty": Database["public"]['Enums']["experience_level"],"equipment": (Database["public"]['Enums']["equipment"])[],"id": string,"image_url": string | null,"instructions": (string)[],"muscle_groups": (string)[],"name": string,"slug": string,"tips": (string)[],"updated_at": string,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["exercise_category"],"created_at"?: string,"default_reps"?: number | null,"default_seconds"?: number | null,"description": string,"difficulty": Database["public"]['Enums']["experience_level"],"equipment": (Database["public"]['Enums']["equipment"])[],"id"?: string,"image_url"?: string | null,"instructions"?: (string)[],"muscle_groups"?: (string)[],"name": string,"slug": string,"tips"?: (string)[],"updated_at"?: string,"video_url"?: string | null
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["exercise_category"],"created_at"?: string,"default_reps"?: number | null,"default_seconds"?: number | null,"description"?: string,"difficulty"?: Database["public"]['Enums']["experience_level"],"equipment"?: (Database["public"]['Enums']["equipment"])[],"id"?: string,"image_url"?: string | null,"instructions"?: (string)[],"muscle_groups"?: (string)[],"name"?: string,"slug"?: string,"tips"?: (string)[],"updated_at"?: string,"video_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"plan_assignments": {
                  Row: {
                    "created_at": string,"ended_on": string | null,"id": string,"plan_id": string,"started_on": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_on"?: string | null,"id"?: string,"plan_id": string,"started_on"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"ended_on"?: string | null,"id"?: string,"plan_id"?: string,"started_on"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_assignments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "workout_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_session_exercises": {
                  Row: {
                    "created_at": string,"exercise_id": string,"id": string,"plan_session_id": string,"position": number,"reps": number | null,"rest_seconds": number,"seconds": number | null,"sets": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"id"?: string,"plan_session_id": string,"position": number,"reps"?: number | null,"rest_seconds"?: number,"seconds"?: number | null,"sets": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"id"?: string,"plan_session_id"?: string,"position"?: number,"reps"?: number | null,"rest_seconds"?: number,"seconds"?: number | null,"sets"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_session_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_session_exercises_plan_session_id_fkey"
      columns: ["plan_session_id"]
isOneToOne: false
      referencedRelation: "plan_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_sessions": {
                  Row: {
                    "created_at": string,"est_minutes": number,"id": string,"name": string,"plan_id": string,"position": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"est_minutes": number,"id"?: string,"name": string,"plan_id": string,"position": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"est_minutes"?: number,"id"?: string,"name"?: string,"plan_id"?: string,"position"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_sessions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "workout_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "age": number | null,"created_at": string,"id": string,"name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age"?: number | null,"created_at"?: string,"id": string,"name"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "age"?: number | null,"created_at"?: string,"id"?: string,"name"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"session_exercises": {
                  Row: {
                    "created_at": string,"exercise_id": string,"id": string,"position": number,"reps_done": number | null,"seconds_done": number | null,"session_id": string,"sets_done": number,"skipped": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"id"?: string,"position": number,"reps_done"?: number | null,"seconds_done"?: number | null,"session_id": string,"sets_done"?: number,"skipped"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"id"?: string,"position"?: number,"reps_done"?: number | null,"seconds_done"?: number | null,"session_id"?: string,"sets_done"?: number,"skipped"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_exercises_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "workout_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"user_achievements": {
                  Row: {
                    "code": string,"created_at": string,"unlocked_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"unlocked_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"unlocked_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_achievements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_favorites": {
                  Row: {
                    "created_at": string,"exercise_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"exercise_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_favorites_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_preferences": {
                  Row: {
                    "created_at": string,"days_per_week": number,"equipment": (Database["public"]['Enums']["equipment"])[],"goal": Database["public"]['Enums']["fitness_goal"],"level": Database["public"]['Enums']["experience_level"],"location": Database["public"]['Enums']["training_location"],"onboarded_at": string,"session_minutes": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days_per_week": number,"equipment": (Database["public"]['Enums']["equipment"])[],"goal": Database["public"]['Enums']["fitness_goal"],"level": Database["public"]['Enums']["experience_level"],"location": Database["public"]['Enums']["training_location"],"onboarded_at"?: string,"session_minutes": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"days_per_week"?: number,"equipment"?: (Database["public"]['Enums']["equipment"])[],"goal"?: Database["public"]['Enums']["fitness_goal"],"level"?: Database["public"]['Enums']["experience_level"],"location"?: Database["public"]['Enums']["training_location"],"onboarded_at"?: string,"session_minutes"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_plans": {
                  Row: {
                    "created_at": string,"description": string,"equipment": (Database["public"]['Enums']["equipment"])[],"goal": Database["public"]['Enums']["fitness_goal"],"id": string,"level": Database["public"]['Enums']["experience_level"],"location": Database["public"]['Enums']["training_location"],"name": string,"sessions_per_week": number,"updated_at": string,"weeks": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"equipment": (Database["public"]['Enums']["equipment"])[],"goal": Database["public"]['Enums']["fitness_goal"],"id"?: string,"level": Database["public"]['Enums']["experience_level"],"location": Database["public"]['Enums']["training_location"],"name": string,"sessions_per_week": number,"updated_at"?: string,"weeks": number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"equipment"?: (Database["public"]['Enums']["equipment"])[],"goal"?: Database["public"]['Enums']["fitness_goal"],"id"?: string,"level"?: Database["public"]['Enums']["experience_level"],"location"?: Database["public"]['Enums']["training_location"],"name"?: string,"sessions_per_week"?: number,"updated_at"?: string,"weeks"?: number
                  }
                  Relationships: [
                    
                  ]
                },"workout_sessions": {
                  Row: {
                    "active_seconds": number,"created_at": string,"ended_at": string,"id": string,"plan_session_id": string | null,"started_at": string,"status": Database["public"]['Enums']["session_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_seconds"?: number,"created_at"?: string,"ended_at": string,"id"?: string,"plan_session_id"?: string | null,"started_at": string,"status": Database["public"]['Enums']["session_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active_seconds"?: number,"created_at"?: string,"ended_at"?: string,"id"?: string,"plan_session_id"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sessions_plan_session_id_fkey"
      columns: ["plan_session_id"]
isOneToOne: false
      referencedRelation: "plan_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "assign_plan":
{ Args: { "p_plan_id": string }; Returns: {
              "created_at": string,
"ended_on": string | null,
"id": string,
"plan_id": string,
"started_on": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "plan_assignments"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "equipment": "none"|"dumbbells"|"resistance_bands"|"full_gym","exercise_category": "full_body"|"chest"|"back"|"shoulders"|"arms"|"legs"|"core"|"cardio","experience_level": "beginner"|"intermediate"|"advanced","fitness_goal": "lose_weight"|"build_muscle"|"improve_endurance"|"stay_active"|"general_fitness","session_status": "completed"|"cancelled","training_location": "home"|"gym"|"outdoors"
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
            "equipment": ["none", "dumbbells", "resistance_bands", "full_gym"],"exercise_category": ["full_body", "chest", "back", "shoulders", "arms", "legs", "core", "cardio"],"experience_level": ["beginner", "intermediate", "advanced"],"fitness_goal": ["lose_weight", "build_muscle", "improve_endurance", "stay_active", "general_fitness"],"session_status": ["completed", "cancelled"],"training_location": ["home", "gym", "outdoors"]
          }
        }
} as const
