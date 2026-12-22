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
          en_route_at: string | null;
          no_show_at: string | null;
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
          en_route_at?: string | null;
          no_show_at?: string | null;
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
          email: string | null;
          phone: string;
          blood_type_id: number;
          age: number;
          gender: "male" | "female";
          city: string;
          latitude: number | null;
          longitude: number | null;
          is_verified: boolean;
          is_available: boolean;
          notification_pref: "sms" | "whatsapp" | "both" | "email";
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
          email?: string | null;
          phone: string;
          blood_type_id: number;
          age: number;
          gender: "male" | "female";
          city: string;
          latitude?: number | null;
          longitude?: number | null;
          is_verified?: boolean;
          is_available?: boolean;
          notification_pref?: "sms" | "whatsapp" | "both" | "email";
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
          email?: string | null;
          phone?: string;
          blood_type_id?: number;
          age?: number;
          gender?: "male" | "female";
          city?: string;
          latitude?: number | null;
          longitude?: number | null;
          is_verified?: boolean;
          is_available?: boolean;
          notification_pref?: "sms" | "whatsapp" | "both" | "email";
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
      admins: {
        Row: {
          id: number;
          auth_user_id: string | null;
          name: string;
          email: string;
          role: "super_admin" | "moh_viewer";
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          auth_user_id?: string | null;
          name: string;
          email: string;
          role?: "super_admin" | "moh_viewer";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          auth_user_id?: string | null;
          name?: string;
          email?: string;
          role?: "super_admin" | "moh_viewer";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notification_logs: {
        Row: {
          id: number;
          donor_id: number | null;
          blood_request_id: number | null;
          channel: "sms" | "whatsapp" | "push" | "email";
          type:
            | "emergency_alert"
            | "response_confirm"
            | "request_update"
            | "donation_confirm"
            | "eligibility_reminder"
            | "welcome"
            | "otp";
          recipient_phone: string | null;
          recipient_email: string | null;
          message_body: string;
          status: "queued" | "sent" | "delivered" | "failed";
          provider_message_id: string | null;
          sent_at: string | null;
          delivered_at: string | null;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          donor_id?: number | null;
          blood_request_id?: number | null;
          channel: "sms" | "whatsapp" | "push" | "email";
          type:
            | "emergency_alert"
            | "response_confirm"
            | "request_update"
            | "donation_confirm"
            | "eligibility_reminder"
            | "welcome"
            | "otp";
          recipient_phone?: string | null;
          recipient_email?: string | null;
          message_body: string;
          status?: "queued" | "sent" | "delivered" | "failed";
          provider_message_id?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          donor_id?: number | null;
          blood_request_id?: number | null;
          channel?: "sms" | "whatsapp" | "push" | "email";
          type?:
            | "emergency_alert"
            | "response_confirm"
            | "request_update"
            | "donation_confirm"
            | "eligibility_reminder"
            | "welcome"
            | "otp";
          recipient_phone?: string | null;
          recipient_email?: string | null;
          message_body?: string;
          status?: "queued" | "sent" | "delivered" | "failed";
          provider_message_id?: string | null;
          sent_at?: string | null;
          delivered_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      alert_waves: {
        Row: {
          id: number;
          blood_request_id: number;
          wave_number: number;
          radius_km: number;
          donors_alerted: number;
          status: "pending" | "dispatched" | "cancelled";
          scheduled_at: string;
          dispatched_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          blood_request_id: number;
          wave_number: number;
          radius_km: number;
          donors_alerted?: number;
          status?: "pending" | "dispatched" | "cancelled";
          scheduled_at: string;
          dispatched_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          blood_request_id?: number;
          wave_number?: number;
          radius_km?: number;
          donors_alerted?: number;
          status?: "pending" | "dispatched" | "cancelled";
          scheduled_at?: string;
          dispatched_at?: string | null;
          created_at?: string;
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
      staff_mark_response_no_show: {
        Args: { p_response_id: number };
        Returns: undefined;
      };
      staff_request_alert_deliveries: {
        Args: { p_request_id: number };
        Returns: {
          donor_id: number;
          channel: string;
          status: string;
          sent_at: string | null;
          error_message: string | null;
          created_at: string;
        }[];
      };
      donor_mark_en_route: {
        Args: { p_request_id: number };
        Returns: string;
      };
      donor_respond_via_link: {
        Args: { p_donor_id: number; p_request_id: number; p_status: string };
        Returns: string;
      };
      staff_verify_donor: {
        Args: { p_donor_id: number; p_blood_type_code: string };
        Returns: undefined;
      };
      donor_set_blood_type: {
        Args: { p_blood_type_code: string };
        Returns: undefined;
      };
      is_active_hospital_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_platform_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_super_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      admin_stats_overview: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_set_donor_active: {
        Args: { p_donor_id: number; p_is_active: boolean };
        Returns: undefined;
      };
      admin_cancel_blood_request: {
        Args: { p_request_id: number };
        Returns: undefined;
      };
      cancel_stale_alert_waves: {
        Args: Record<string, never>;
        Returns: number;
      };
      claim_due_alert_waves: {
        Args: { p_limit?: number };
        Returns: {
          id: number;
          blood_request_id: number;
          wave_number: number;
          radius_km: number;
          donors_alerted: number;
          status: "pending" | "dispatched" | "cancelled";
          scheduled_at: string;
          dispatched_at: string | null;
          created_at: string;
        }[];
      };
      donor_active_requests: {
        Args: Record<string, never>;
        Returns: {
          id: number;
          blood_type: string;
          units_needed: number;
          urgency: "critical" | "urgent" | "routine";
          status:
            | "open"
            | "partially_fulfilled"
            | "fulfilled"
            | "expired"
            | "cancelled";
          hospital_name: string;
          hospital_city: string;
          hospital_latitude: number;
          hospital_longitude: number;
          contact_name: string | null;
          contact_phone: string | null;
          my_response: string | null;
          created_at: string;
        }[];
      };
      donor_response_history: {
        Args: Record<string, never>;
        Returns: {
          response_id: number;
          request_id: number;
          response_status: string;
          responded_at: string | null;
          arrived_at: string | null;
          donated_at: string | null;
          alerted_at: string;
          blood_type: string;
          urgency: "critical" | "urgent" | "routine";
          request_status:
            | "open"
            | "partially_fulfilled"
            | "fulfilled"
            | "expired"
            | "cancelled";
          hospital_name: string;
          hospital_city: string;
        }[];
      };
      donor_request_by_id: {
        Args: { p_request_id: number };
        Returns: {
          id: number;
          blood_type: string;
          units_needed: number;
          urgency: "critical" | "urgent" | "routine";
          status:
            | "open"
            | "partially_fulfilled"
            | "fulfilled"
            | "expired"
            | "cancelled";
          hospital_name: string;
          hospital_city: string;
          hospital_latitude: number;
          hospital_longitude: number;
          contact_name: string | null;
          contact_phone: string | null;
          my_response: string | null;
          created_at: string;
          my_en_route_at: string | null;
          my_arrived_at: string | null;
          my_donated_at: string | null;
        }[];
      };
      donor_respond_to_request: {
        Args: { p_request_id: number; p_status: string };
        Returns: {
          id: number;
          blood_request_id: number;
          donor_id: number;
          status: "accepted" | "declined" | "no_response";
          responded_at: string | null;
        }[];
      };
      staff_match_candidates: {
        Args: { p_request_id: number };
        Returns: {
          id: number;
          blood_type: string;
          is_verified: boolean;
          is_available: boolean;
          is_active: boolean;
          next_eligible_date: string | null;
          total_donations: number;
          latitude: number | null;
          longitude: number | null;
          city: string;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
