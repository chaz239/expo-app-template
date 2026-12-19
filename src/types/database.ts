export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.5';
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      card_rows: {
        Row: {
          card_in: number | null;
          card_out: number | null;
          card_total: number | null;
          confidence: number[];
          created_at: string;
          id: string;
          name_as_read: string;
          name_confidence: number;
          organization_id: string;
          player_id: string | null;
          position: number;
          scorecard_id: string;
          scores: (number | null)[];
        };
        Insert: {
          card_in?: number | null;
          card_out?: number | null;
          card_total?: number | null;
          confidence: number[];
          created_at?: string;
          id?: string;
          name_as_read?: string;
          name_confidence?: number;
          organization_id: string;
          player_id?: string | null;
          position: number;
          scorecard_id: string;
          scores: (number | null)[];
        };
        Update: {
          card_in?: number | null;
          card_out?: number | null;
          card_total?: number | null;
          confidence?: number[];
          created_at?: string;
          id?: string;
          name_as_read?: string;
          name_confidence?: number;
          organization_id?: string;
          player_id?: string | null;
          position?: number;
          scorecard_id?: string;
          scores?: (number | null)[];
        };
        Relationships: [];
      };
      courses: {
        Row: {
          course_rating: number | null;
          created_at: string;
          holes: number;
          id: string;
          name: string;
          organization_id: string;
          par: number[];
          slope: number | null;
          stroke_index: number[];
          tee_name: string;
        };
        Insert: {
          course_rating?: number | null;
          created_at?: string;
          holes: number;
          id?: string;
          name: string;
          organization_id: string;
          par: number[];
          slope?: number | null;
          stroke_index: number[];
          tee_name?: string;
        };
        Update: {
          course_rating?: number | null;
          created_at?: string;
          holes?: number;
          id?: string;
          name?: string;
          organization_id?: string;
          par?: number[];
          slope?: number | null;
          stroke_index?: number[];
          tee_name?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          course_id: string;
          created_at: string;
          created_by: string | null;
          event_date: string;
          id: string;
          name: string;
          organization_id: string;
          status: string;
        };
        Insert: {
          course_id: string;
          created_at?: string;
          created_by?: string | null;
          event_date: string;
          id?: string;
          name: string;
          organization_id: string;
          status?: string;
        };
        Update: {
          course_id?: string;
          created_at?: string;
          created_by?: string | null;
          event_date?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          status?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          created_at: string;
          organization_id: string;
          role: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          organization_id: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          organization_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          invite_code: string;
          kind: string;
          name: string;
          retain_card_photos: boolean;
          scoring_software: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string;
          id?: string;
          invite_code?: string;
          kind: string;
          name: string;
          retain_card_photos?: boolean;
          scoring_software?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          invite_code?: string;
          kind?: string;
          name?: string;
          retain_card_photos?: boolean;
          scoring_software?: string;
        };
        Relationships: [];
      };
      players: {
        Row: {
          created_at: string;
          ghin_number: string | null;
          handicap_index: number | null;
          id: string;
          name: string;
          organization_id: string;
        };
        Insert: {
          created_at?: string;
          ghin_number?: string | null;
          handicap_index?: number | null;
          id?: string;
          name: string;
          organization_id: string;
        };
        Update: {
          created_at?: string;
          ghin_number?: string | null;
          handicap_index?: number | null;
          id?: string;
          name?: string;
          organization_id?: string;
        };
        Relationships: [];
      };
      billing_settings: {
        Row: {
          enforce_event_limit: boolean;
          free_events: number;
          id: boolean;
        };
        Insert: {
          enforce_event_limit?: boolean;
          free_events?: number;
          id?: boolean;
        };
        Update: {
          enforce_event_limit?: boolean;
          free_events?: number;
          id?: boolean;
        };
        Relationships: [];
      };
      subscriber_entitlements: {
        Row: {
          active: boolean;
          entitlement: string;
          expires_at: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          active?: boolean;
          entitlement: string;
          expires_at?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          entitlement?: string;
          expires_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      scan_usage: {
        Row: {
          day: string;
          organization_id: string;
          scans: number;
        };
        Insert: {
          day?: string;
          organization_id: string;
          scans?: number;
        };
        Update: {
          day?: string;
          organization_id?: string;
          scans?: number;
        };
        Relationships: [];
      };
      scorecards: {
        Row: {
          attested: boolean | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          corrected_cells: number;
          created_at: string;
          created_by: string | null;
          error: string | null;
          event_id: string;
          group_label: string | null;
          id: string;
          image_path: string | null;
          model: string | null;
          organization_id: string;
          raw_extraction: Json | null;
          read_ms: number | null;
          source_hash: string | null;
          status: string;
        };
        Insert: {
          attested?: boolean | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          corrected_cells?: number;
          created_at?: string;
          created_by?: string | null;
          error?: string | null;
          event_id: string;
          group_label?: string | null;
          id?: string;
          image_path?: string | null;
          model?: string | null;
          organization_id: string;
          raw_extraction?: Json | null;
          read_ms?: number | null;
          source_hash?: string | null;
          status?: string;
        };
        Update: {
          attested?: boolean | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          corrected_cells?: number;
          created_at?: string;
          created_by?: string | null;
          error?: string | null;
          event_id?: string;
          group_label?: string | null;
          id?: string;
          image_path?: string | null;
          model?: string | null;
          organization_id?: string;
          raw_extraction?: Json | null;
          read_ms?: number | null;
          source_hash?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      onboarding_responses: {
        Row: {
          created_at: string;
          id: string;
          payload: Json;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          payload?: Json;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          payload?: Json;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          onboarding_complete: boolean;
          updated_at: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          onboarding_complete?: boolean;
          updated_at?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          onboarding_complete?: boolean;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      consume_scan_quota: {
        Args: { org: string };
        Returns: number;
      };
      create_organization: {
        Args: { org_name: string; org_kind: string; software: string };
        Returns: string;
      };
      event_is_open: {
        Args: { event: string };
        Returns: boolean;
      };
      join_organization: {
        Args: { code: string };
        Returns: string;
      };
      organization_is_entitled: {
        Args: { org: string };
        Returns: boolean;
      };
      rotate_invite_code: {
        Args: { org: string };
        Returns: string;
      };
      save_card_review: {
        Args: { card: string; card_rows_json: Json; corrected: number; confirm: boolean };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
