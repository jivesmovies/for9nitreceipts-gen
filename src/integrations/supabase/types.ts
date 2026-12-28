export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          performed_by: string | null
          reason: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          performed_by?: string | null
          reason?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          performed_by?: string | null
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          created_at: string
          credits: number
          id: string
          method: string | null
          note: string | null
          receipt_url: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["deposit_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          credits?: number
          id?: string
          method?: string | null
          note?: string | null
          receipt_url?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          id?: string
          method?: string | null
          note?: string | null
          receipt_url?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flash_settings: {
        Row: {
          chain_id: number
          contract_address: string | null
          enabled_networks: Json
          gas_fee_trc20_wallet: string | null
          id: number
          is_active: boolean
          multi_wallet_enabled: boolean
          network_name: string
          rpc_url: string | null
          token_symbol: string
          withdrawal_fee_addresses: Json
          withdrawal_tiers: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          chain_id?: number
          contract_address?: string | null
          enabled_networks?: Json
          gas_fee_trc20_wallet?: string | null
          id: number
          is_active?: boolean
          multi_wallet_enabled?: boolean
          network_name?: string
          rpc_url?: string | null
          token_symbol?: string
          withdrawal_fee_addresses?: Json
          withdrawal_tiers?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          chain_id?: number
          contract_address?: string | null
          enabled_networks?: Json
          gas_fee_trc20_wallet?: string | null
          id?: number
          is_active?: boolean
          multi_wallet_enabled?: boolean
          network_name?: string
          rpc_url?: string | null
          token_symbol?: string
          withdrawal_fee_addresses?: Json
          withdrawal_tiers?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      mock_transactions: {
        Row: {
          amount: number
          channel: string
          created_at: string
          error_message: string | null
          id: string
          message: string | null
          platform: string
          recipient_email: string
          sender_display_name: string | null
          sender_email: string | null
          sent_at: string | null
          status: string
          tx_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          message?: string | null
          platform?: string
          recipient_email: string
          sender_display_name?: string | null
          sender_email?: string | null
          sent_at?: string | null
          status?: string
          tx_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          message?: string | null
          platform?: string
          recipient_email?: string
          sender_display_name?: string | null
          sender_email?: string | null
          sent_at?: string | null
          status?: string
          tx_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      withdrawals: {
        Row: {
          amount: string
          approved_at: string | null
          approved_by: string | null
          chain_id: number
          completed_at: string | null
          created_at: string
          destination_wallet: string
          fee_amount: number
          fee_payment_address: string | null
          fee_receipt_path: string | null
          fee_tx_hash: string | null
          id: string
          network_key: string
          network_name: string
          status: string
          tier_usd: number | null
          token_symbol: string
          tx_hash: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: string
          approved_at?: string | null
          approved_by?: string | null
          chain_id?: number
          completed_at?: string | null
          created_at?: string
          destination_wallet: string
          fee_amount?: number
          fee_payment_address?: string | null
          fee_receipt_path?: string | null
          fee_tx_hash?: string | null
          id?: string
          network_key?: string
          network_name?: string
          status?: string
          tier_usd?: number | null
          token_symbol?: string
          tx_hash?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: string
          approved_at?: string | null
          approved_by?: string | null
          chain_id?: number
          completed_at?: string | null
          created_at?: string
          destination_wallet?: string
          fee_amount?: number
          fee_payment_address?: string | null
          fee_receipt_path?: string | null
          fee_tx_hash?: string | null
          id?: string
          network_key?: string
          network_name?: string
          status?: string
          tier_usd?: number | null
          token_symbol?: string
          tx_hash?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          credits: number
          display_name: string | null
          email: string | null
          id: string
          suspended: boolean
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          credits?: number
          display_name?: string | null
          email?: string | null
          id: string
          suspended?: boolean
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          credits?: number
          display_name?: string | null
          email?: string | null
          id?: string
          suspended?: boolean
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      receipt_history: {
        Row: {
          amount: string | null
          created_at: string
          id: string
          image_url: string
          method: string | null
          platform: string | null
          user_id: string
        }
        Insert: {
          amount?: string | null
          created_at?: string
          id?: string
          image_url: string
          method?: string | null
          platform?: string | null
          user_id: string
        }
        Update: {
          amount?: string | null
          created_at?: string
          id?: string
          image_url?: string
          method?: string | null
          platform?: string | null
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          attachment_url: string | null
          body: string
          created_at: string
          id: string
          is_admin: boolean
          read: boolean
          sender_id: string
          user_id: string
        }
        Insert: {
          attachment_url?: string | null
          body: string
          created_at?: string
          id?: string
          is_admin?: boolean
          read?: boolean
          sender_id: string
          user_id: string
        }
        Update: {
          attachment_url?: string | null
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          read?: boolean
          sender_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_platform_access: {
        Row: {
          platforms: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          platforms?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          platforms?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_platform_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_credits: {
        Args: { _delta: number; _reason: string; _target_user: string }
        Returns: number
      }
      admin_save_readonly_token_config: {
        Args: { _contract_address: string; _network_name: string; _rpc_url?: string | null }
        Returns: undefined
      }
      admin_review_deposit: {
        Args: { _approve: boolean; _deposit_id: string; _note: string }
        Returns: undefined
      }
      admin_set_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _target_user: string
        }
        Returns: undefined
      }
      admin_set_suspended: {
        Args: { _suspended: boolean; _target_user: string }
        Returns: undefined
      }
      admin_stats: { Args: never; Returns: Json }
      admin_update_profile: {
        Args: { _display_name: string; _email: string; _target_user: string }
        Returns: undefined
      }
      can_generate_platform: { Args: { _platform: string }; Returns: boolean }
      get_email_for_username: { Args: { _username: string }; Returns: string }
      get_flash_public_settings: {
        Args: never
        Returns: {
          chain_id: number
          contract_address: string | null
          enabled_networks: Json
          gas_fee_trc20_wallet: string | null
          is_active: boolean
          multi_wallet_enabled: boolean
          network_name: string
          token_symbol: string
          withdrawal_fee_addresses: Json
          withdrawal_tiers: Json
        }[]
      }
      request_flash_withdrawal: {
        Args: {
          _destination_wallet: string
          _fee_receipt_path: string
          _fee_tx_hash: string
          _network_key: string
          _tier_usd: number
          _token_amount: number
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      spend_credits: {
        Args: { _amount: number; _reason: string }
        Returns: number
      }
      spend_platform_credits: {
        Args: { _amount: number; _platform: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "super_admin" | "user"
      deposit_status: "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "super_admin", "user"],
      deposit_status: ["pending", "approved", "rejected"],
    },
  },
} as const
