/**
 * Regenerate after schema changes:
 *   supabase gen types typescript --local > src/lib/supabase/database.types.ts
 * Or for a linked remote project:
 *   supabase gen types typescript --linked > src/lib/supabase/database.types.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      blood_types: {
        Row: {
          id: number;
          code: string;
          label: string;
          sort_order: number;
        };
        Insert: {
          id?: number;
          code: string;
          label: string;
          sort_order?: number;
        };
        Update: {
          id?: number;
          code?: string;
          label?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      blood_requests: {
        Row: {
          id: number;
          hospital_id: number;
          staff_id: number;
          blood_type_id: number;
          units_needed: number;
          units_fulfilled: number;
          urgency: "critical" | "urgent" | "routine";
          status: "open" | "partially_fulfilled" | "fulfilled" | "expired" | "cancelled";
          patient_notes: string | null;
          contact_name: string;
          contact_phone: string;
          current_wave: number;
          wave_1_sent_at: string | null;
          wave_2_sent_at: string | null;
          wave_3_sent_at: string | null;
          expires_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          hospital_id: number;
          staff_id: number;
          blood_type_id: number;
          units_needed: number;
          units_fulfilled?: number;
          urgency: "critical" | "urgent" | "routine";
          status?: "open" | "partially_fulfilled" | "fulfilled" | "expired" | "cancelled";
          patient_notes?: string | null;
          contact_name: string;
          contact_phone: string;
          current_wave?: number;
          wave_1_sent_at?: string | null;
          wave_2_sent_at?: string | null;
          wave_3_sent_at?: string | null;
          expires_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          hospital_id?: number;
          staff_id?: number;
          blood_type_id?: number;
          units_needed?: number;
          units_fulfilled?: number;
          urgency?: "critical" | "urgent" | "routine";
          status?: "open" | "partially_fulfilled" | "fulfilled" | "expired" | "cancelled";
          patient_notes?: string | null;
          contact_name?: string;
          contact_phone?: string;
          current_wave?: number;
          wave_1_sent_at?: string | null;
          wave_2_sent_at?: string | null;
          wave_3_sent_at?: string | null;
          expires_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blood_requests_blood_type_id_fkey";
            columns: ["blood_type_id"];
            isOneToOne: false;
            referencedRelation: "blood_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blood_requests_hospital_id_fkey";
            columns: ["hospital_id"];
            isOneToOne: false;
            referencedRelation: "hospitals";
            referencedColumns: ["id"];
          },
        ];
      };
      donor_responses: {
        Row: {
          id: number;
          blood_request_id: number;
          donor_id: number;
          status: "accepted" | "declined" | "no_response";
          responded_at: string | null;
          arrived_at: string | null;
          donated_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          blood_request_id: number;
          donor_id: number;
          status?: "accepted" | "declined" | "no_response";
          responded_at?: string | null;
          arrived_at?: string | null;
          donated_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          blood_request_id?: number;
          donor_id?: number;
          status?: "accepted" | "declined" | "no_response";
          responded_at?: string | null;
          arrived_at?: string | null;
          donated_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      donations: {
        Row: {
          id: number;
          donor_id: number;
          hospital_id: number;
          blood_request_id: number | null;
          blood_type_id: number;
          donated_at: string;
          created_at: string;
        };
        Insert: {
          id?: number;
          donor_id: number;
          hospital_id: number;
          blood_request_id?: number | null;
          blood_type_id: number;
          donated_at: string;
          created_at?: string;
        };
        Update: {
          id?: number;
          donor_id?: number;
          hospital_id?: number;
          blood_request_id?: number | null;
          blood_type_id?: number;
          donated_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "donations_blood_type_id_fkey";
            columns: ["blood_type_id"];
            isOneToOne: false;
            referencedRelation: "blood_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "donations_hospital_id_fkey";
            columns: ["hospital_id"];
            isOneToOne: false;
            referencedRelation: "hospitals";
            referencedColumns: ["id"];
          },
        ];
      };
      blood_inventory: {
        Row: {
          id: number;
          hospital_id: number;
          blood_type_id: number;
          units_available: number;
          threshold_low: number;
          threshold_critical: number;
          updated_by: number | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          hospital_id: number;
          blood_type_id: number;
          units_available?: number;
          threshold_low?: number;
          threshold_critical?: number;
          updated_by?: number | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          hospital_id?: number;
          blood_type_id?: number;
          units_available?: number;
          threshold_low?: number;
          threshold_critical?: number;
          updated_by?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blood_inventory_blood_type_id_fkey";
            columns: ["blood_type_id"];
            isOneToOne: false;
            referencedRelation: "blood_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blood_inventory_hospital_id_fkey";
            columns: ["hospital_id"];
            isOneToOne: false;
            referencedRelation: "hospitals";
            referencedColumns: ["id"];
          },
        ];
      };
      donors: {
        Row: {
          id: number;
          auth_user_id: string | null;
          name: string;
          phone: string;
          blood_type_id: number;
          age: number;
          gender: "male" | "female";
          city: string;
          latitude: number | null;
          longitude: number | null;
          is_verified: boolean;
          is_available: boolean;
          notification_pref: "sms" | "whatsapp" | "both";
          last_donation_date: string | null;
          next_eligible_date: string | null;
          total_donations: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          auth_user_id?: string | null;
          name: string;
          phone: string;
          blood_type_id: number;
          age: number;
          gender: "male" | "female";
          city: string;
          latitude?: number | null;
          longitude?: number | null;
          is_verified?: boolean;
          is_available?: boolean;
          notification_pref?: "sms" | "whatsapp" | "both";
          last_donation_date?: string | null;
          next_eligible_date?: string | null;
          total_donations?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          auth_user_id?: string | null;
          name?: string;
          phone?: string;
          blood_type_id?: number;
          age?: number;
          gender?: "male" | "female";
          city?: string;
          latitude?: number | null;
          longitude?: number | null;
          is_verified?: boolean;
          is_available?: boolean;
          notification_pref?: "sms" | "whatsapp" | "both";
          last_donation_date?: string | null;
          next_eligible_date?: string | null;
          total_donations?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "donors_blood_type_id_fkey";
            columns: ["blood_type_id"];
            isOneToOne: false;
            referencedRelation: "blood_types";
            referencedColumns: ["id"];
          },
        ];
      };
      hospitals: {
        Row: {
          id: number;
          name: string;
          city: string;
          region: string;
          latitude: number;
          longitude: number;
          phone: string;
          operating_hours: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          name: string;
          city: string;
          region: string;
          latitude: number;
          longitude: number;
          phone: string;
          operating_hours?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          name?: string;
          city?: string;
          region?: string;
          latitude?: number;
          longitude?: number;
          phone?: string;
          operating_hours?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      hospital_staff: {
        Row: {
          id: number;
          auth_user_id: string | null;
          hospital_id: number;
          name: string;
          email: string;
          phone: string;
          role: "admin" | "staff";
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          auth_user_id?: string | null;
          hospital_id: number;
          name: string;
          email: string;
          phone: string;
          role?: "admin" | "staff";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          auth_user_id?: string | null;
          hospital_id?: number;
          name?: string;
          email?: string;
          phone?: string;
          role?: "admin" | "staff";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hospital_staff_hospital_id_fkey";
            columns: ["hospital_id"];
            isOneToOne: false;
            referencedRelation: "hospitals";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      link_donor_by_phone: {
        Args: { p_phone: string };
        Returns: number;
      };
      donor_blood_group_stats: {
        Args: Record<string, never>;
        Returns: {
          code: string;
          donor_count: number;
          percent: number;
        }[];
      };
      staff_mark_response_arrived: {
        Args: { p_response_id: number };
        Returns: undefined;
      };
      staff_mark_response_donated: {
        Args: { p_response_id: number };
        Returns: undefined;
      };
      staff_verify_donor: {
        Args: { p_donor_id: number; p_blood_type_code: string };
        Returns: undefined;
      };
      is_active_hospital_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
