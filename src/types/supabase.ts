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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activitati_agricole: {
        Row: {
          client_sync_id: string
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          cultura_id: string | null
          data_aplicare: string
          data_origin: string | null
          demo_seed_id: string | null
          doza: string | null
          id: string
          id_activitate: string
          lot_id?: string | null
          observatii: string | null
          operator: string | null
          parcela_id: string | null
          produs_utilizat: string | null
          status?: string | null
          sync_status: string | null
          tenant_id: string | null
          timp_pauza_zile: number | null
          tip_activitate: string | null
          tip_deprecat: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          cultura_id?: string | null
          data_aplicare: string
          data_origin?: string | null
          demo_seed_id?: string | null
          doza?: string | null
          id?: string
          id_activitate: string
          lot_id?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id?: string | null
          produs_utilizat?: string | null
          status?: string | null
          sync_status?: string | null
          tenant_id?: string | null
          timp_pauza_zile?: number | null
          tip_activitate?: string | null
          tip_deprecat?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          cultura_id?: string | null
          data_aplicare?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          doza?: string | null
          id?: string
          id_activitate?: string
          lot_id?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id?: string | null
          produs_utilizat?: string | null
          status?: string | null
          sync_status?: string | null
          tenant_id?: string | null
          timp_pauza_zile?: number | null
          tip_activitate?: string | null
          tip_deprecat?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activitati_agricole_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      activitati_extra_season: {
        Row: {
          cost_lei: number | null
          created_at: string | null
          data: string
          descriere: string | null
          id: string
          id_activitate: string
          manopera_ore: number | null
          manopera_persoane: number | null
          observatii: string | null
          parcela_id: string | null
          tenant_id: string
          tip_activitate: string
          updated_at: string | null
        }
        Insert: {
          cost_lei?: number | null
          created_at?: string | null
          data: string
          descriere?: string | null
          id?: string
          id_activitate: string
          manopera_ore?: number | null
          manopera_persoane?: number | null
          observatii?: string | null
          parcela_id?: string | null
          tenant_id: string
          tip_activitate: string
          updated_at?: string | null
        }
        Update: {
          cost_lei?: number | null
          created_at?: string | null
          data?: string
          descriere?: string | null
          id?: string
          id_activitate?: string
          manopera_ore?: number | null
          manopera_persoane?: number | null
          observatii?: string | null
          parcela_id?: string | null
          tenant_id?: string
          tip_activitate?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activitati_extra_season_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_extra_season_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_extra_season_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          mesaj_user: string | null
          pathname: string | null
          raspuns_ai: string | null
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mesaj_user?: string | null
          pathname?: string | null
          raspuns_ai?: string | null
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mesaj_user?: string | null
          pathname?: string | null
          raspuns_ai?: string | null
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_log: {
        Row: {
          campuri_lipsa_count: number | null
          confidence: string | null
          created_at: string
          feature: string
          id: string
          success: boolean
          tenant_id: string
          user_id: string
        }
        Insert: {
          campuri_lipsa_count?: number | null
          confidence?: string | null
          created_at?: string
          feature: string
          id?: string
          success?: boolean
          tenant_id: string
          user_id: string
        }
        Update: {
          campuri_lipsa_count?: number | null
          confidence?: string | null
          created_at?: string
          feature?: string
          id?: string
          success?: boolean
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ajustari_stoc: {
        Row: {
          client_sync_id: string | null
          created_at: string
          created_by: string | null
          data: string
          delta_kg: number
          id: string
          motiv: string | null
          tenant_id: string
          tip: string
        }
        Insert: {
          client_sync_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          delta_kg: number
          id?: string
          motiv?: string | null
          tenant_id: string
          tip: string
        }
        Update: {
          client_sync_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          delta_kg?: number
          id?: string
          motiv?: string | null
          tenant_id?: string
          tip?: string
        }
        Relationships: [
          {
            foreignKeyName: "ajustari_stoc_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_dismissals: {
        Row: {
          alert_key: string
          created_at: string
          dismissed_on: string
          id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          alert_key: string
          created_at?: string
          dismissed_on?: string
          id?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          alert_key?: string
          created_at?: string
          dismissed_on?: string
          id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_dismissals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json
          event_name: string
          id: string
          module: string
          page_url: string | null
          session_id: string | null
          status: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_data?: Json
          event_name: string
          id?: string
          module?: string
          page_url?: string | null
          session_id?: string | null
          status?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: Json
          event_name?: string
          id?: string
          module?: string
          page_url?: string | null
          session_id?: string | null
          status?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      aplicari_tratament: {
        Row: {
          cantitate_totala_ml: number | null
          cohort_la_aplicare: string | null
          created_at: string
          created_by: string | null
          cultura_id: string | null
          data_aplicata: string | null
          data_planificata: string | null
          diferente_fata_de_plan: Json | null
          doza_l_per_ha: number | null
          doza_ml_per_hl: number | null
          id: string
          // Migrarea 20261121160000 (neaplicată încă): opțional până la regenerarea tipurilor.
          lot_id?: string | null
          meteo_snapshot: Json | null
          metoda_aplicare: string | null
          observatii: string | null
          operator: string | null
          parcela_id: string
          plan_linie_id: string | null
          produs_id: string | null
          produs_nume_manual: string | null
          scop: string | null
          stadiu_fenologic_id: string | null
          stadiu_la_aplicare: string | null
          status: string
          stoc_mutatie_id: string | null
          sursa: string
          tenant_id: string
          tip_interventie: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          cantitate_totala_ml?: number | null
          cohort_la_aplicare?: string | null
          created_at?: string
          created_by?: string | null
          cultura_id?: string | null
          data_aplicata?: string | null
          data_planificata?: string | null
          diferente_fata_de_plan?: Json | null
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          id?: string
          lot_id?: string | null
          meteo_snapshot?: Json | null
          metoda_aplicare?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id: string
          plan_linie_id?: string | null
          produs_id?: string | null
          produs_nume_manual?: string | null
          scop?: string | null
          stadiu_fenologic_id?: string | null
          stadiu_la_aplicare?: string | null
          status?: string
          stoc_mutatie_id?: string | null
          sursa?: string
          tenant_id: string
          tip_interventie?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cantitate_totala_ml?: number | null
          cohort_la_aplicare?: string | null
          created_at?: string
          created_by?: string | null
          cultura_id?: string | null
          data_aplicata?: string | null
          data_planificata?: string | null
          diferente_fata_de_plan?: Json | null
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          id?: string
          lot_id?: string | null
          meteo_snapshot?: Json | null
          metoda_aplicare?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id?: string
          plan_linie_id?: string | null
          produs_id?: string | null
          produs_nume_manual?: string | null
          scop?: string | null
          stadiu_fenologic_id?: string | null
          stadiu_la_aplicare?: string | null
          status?: string
          stoc_mutatie_id?: string | null
          sursa?: string
          tenant_id?: string
          tip_interventie?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aplicari_tratament_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_plan_linie_id_fkey"
            columns: ["plan_linie_id"]
            isOneToOne: false
            referencedRelation: "planuri_tratament_linii"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse_fitosanitare"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_stadiu_fenologic_id_fkey"
            columns: ["stadiu_fenologic_id"]
            isOneToOne: false
            referencedRelation: "stadii_fenologice_parcela"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_stoc_mutatie_id_fkey"
            columns: ["stoc_mutatie_id"]
            isOneToOne: false
            referencedRelation: "miscari_stoc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      aplicari_tratament_produse: {
        Row: {
          aplicare_id: string
          cantitate_text: string | null
          cantitate_totala: number | null
          created_at: string
          doza_l_per_ha: number | null
          doza_ml_per_hl: number | null
          // Migrarea 20261121160000 (neaplicată încă): opțional până la regenerarea tipurilor.
          doza_g_per_planta?: number | null
          frac_irac_snapshot: string | null
          id: string
          observatii: string | null
          ordine: number
          phi_zile_snapshot: number | null
          plan_linie_produs_id: string | null
          // Migrarea 20261121160000 (neaplicată încă): opțional până la regenerarea tipurilor.
          rezervor?: string | null
          produs_id: string | null
          produs_nume_manual: string | null
          produs_nume_snapshot: string
          stoc_mutatie_id: string | null
          substanta_activa_snapshot: string | null
          tenant_id: string
          tip_snapshot: string | null
          unitate_cantitate: string | null
          updated_at: string
        }
        Insert: {
          aplicare_id: string
          cantitate_text?: string | null
          cantitate_totala?: number | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          doza_g_per_planta?: number | null
          frac_irac_snapshot?: string | null
          id?: string
          observatii?: string | null
          ordine: number
          phi_zile_snapshot?: number | null
          plan_linie_produs_id?: string | null
          rezervor?: string | null
          produs_id?: string | null
          produs_nume_manual?: string | null
          produs_nume_snapshot: string
          stoc_mutatie_id?: string | null
          substanta_activa_snapshot?: string | null
          tenant_id: string
          tip_snapshot?: string | null
          unitate_cantitate?: string | null
          updated_at?: string
        }
        Update: {
          aplicare_id?: string
          cantitate_text?: string | null
          cantitate_totala?: number | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          doza_g_per_planta?: number | null
          frac_irac_snapshot?: string | null
          id?: string
          observatii?: string | null
          ordine?: number
          phi_zile_snapshot?: number | null
          plan_linie_produs_id?: string | null
          rezervor?: string | null
          produs_id?: string | null
          produs_nume_manual?: string | null
          produs_nume_snapshot?: string
          stoc_mutatie_id?: string | null
          substanta_activa_snapshot?: string | null
          tenant_id?: string
          tip_snapshot?: string | null
          unitate_cantitate?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aplicari_tratament_produse_aplicare_id_fkey"
            columns: ["aplicare_id"]
            isOneToOne: false
            referencedRelation: "aplicari_tratament"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_produse_plan_linie_produs_id_fkey"
            columns: ["plan_linie_produs_id"]
            isOneToOne: false
            referencedRelation: "planuri_tratament_linie_produse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_produse_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse_fitosanitare"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_produse_stoc_mutatie_id_fkey"
            columns: ["stoc_mutatie_id"]
            isOneToOne: false
            referencedRelation: "miscari_stoc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicari_tratament_produse_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      association_categories: {
        Row: {
          created_at: string
          is_active: boolean
          key: string
          label: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          is_active?: boolean
          key: string
          label: string
          sort_order: number
        }
        Update: {
          created_at?: string
          is_active?: boolean
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      association_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      association_product_offers: {
        Row: {
          created_at: string
          id: string
          message: string | null
          offered_by: string
          product_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          suggested_price: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          offered_by: string
          product_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_price?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          offered_by?: string
          product_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_price?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "association_product_offers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "produse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "association_product_offers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      association_public_contacts: {
        Row: {
          created_at: string
          email: string | null
          facebook_url: string | null
          instagram_url: string | null
          order_phone: string | null
          phone: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          facebook_url?: string | null
          instagram_url?: string | null
          order_phone?: string | null
          phone?: string | null
          slug?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          facebook_url?: string | null
          instagram_url?: string | null
          order_phone?: string | null
          phone?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: string
          new_plan: string | null
          old_plan: string | null
          target_tenant_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          new_plan?: string | null
          old_plan?: string | null
          target_tenant_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          new_plan?: string | null
          old_plan?: string | null
          target_tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_target_tenant_id_fkey"
            columns: ["target_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      capcane_montate: {
        Row: {
          aplicare_id: string | null
          created_at: string
          created_by: string | null
          data_montare: string
          data_urmatoarea_verificare: string | null
          foto_url: string | null
          id: string
          nr_bucati: number
          observatii: string | null
          parcela_id: string
          status: string
          tenant_id: string
          tip_capcana: string
          updated_at: string
        }
        Insert: {
          aplicare_id?: string | null
          created_at?: string
          created_by?: string | null
          data_montare?: string
          data_urmatoarea_verificare?: string | null
          foto_url?: string | null
          id?: string
          nr_bucati: number
          observatii?: string | null
          parcela_id: string
          status?: string
          tenant_id: string
          tip_capcana: string
          updated_at?: string
        }
        Update: {
          aplicare_id?: string | null
          created_at?: string
          created_by?: string | null
          data_montare?: string
          data_urmatoarea_verificare?: string | null
          foto_url?: string | null
          id?: string
          nr_bucati?: number
          observatii?: string | null
          parcela_id?: string
          status?: string
          tenant_id?: string
          tip_capcana?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "capcane_montate_aplicare_id_fkey"
            columns: ["aplicare_id"]
            isOneToOne: false
            referencedRelation: "aplicari_tratament"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capcane_montate_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capcane_montate_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capcane_montate_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      capcane_verificari: {
        Row: {
          actiune: string | null
          aplicare_id: string | null
          capcana_montata_id: string
          created_at: string
          created_by: string | null
          data_verificare: string
          foto_url: string | null
          id: string
          nr_capturati: number | null
          observatii: string | null
          prag_depasit: boolean | null
          tenant_id: string
        }
        Insert: {
          actiune?: string | null
          aplicare_id?: string | null
          capcana_montata_id: string
          created_at?: string
          created_by?: string | null
          data_verificare?: string
          foto_url?: string | null
          id?: string
          nr_capturati?: number | null
          observatii?: string | null
          prag_depasit?: boolean | null
          tenant_id: string
        }
        Update: {
          actiune?: string | null
          aplicare_id?: string | null
          capcana_montata_id?: string
          created_at?: string
          created_by?: string | null
          data_verificare?: string
          foto_url?: string | null
          id?: string
          nr_capturati?: number | null
          observatii?: string | null
          prag_depasit?: boolean | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capcane_verificari_aplicare_id_fkey"
            columns: ["aplicare_id"]
            isOneToOne: false
            referencedRelation: "aplicari_tratament"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capcane_verificari_capcana_montata_id_fkey"
            columns: ["capcana_montata_id"]
            isOneToOne: false
            referencedRelation: "capcane_montate"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capcane_verificari_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cheltuieli_diverse: {
        Row: {
          categorie: string | null
          client_sync_id: string
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          descriere: string | null
          document_url: string | null
          furnizor: string | null
          id: string
          id_cheltuiala: string
          auto_cheie: string | null
          is_auto_generated: boolean | null
          metoda_plata: string | null
          parcela_id: string | null
          document_tip: string | null
          document_nr: string | null
          regula_recurenta_id: string | null
          suma_lei: number
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          categorie?: string | null
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          data: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          document_url?: string | null
          furnizor?: string | null
          id?: string
          id_cheltuiala: string
          auto_cheie?: string | null
          is_auto_generated?: boolean | null
          metoda_plata?: string | null
          parcela_id?: string | null
          document_tip?: string | null
          document_nr?: string | null
          regula_recurenta_id?: string | null
          suma_lei: number
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          categorie?: string | null
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          document_url?: string | null
          furnizor?: string | null
          id?: string
          id_cheltuiala?: string
          auto_cheie?: string | null
          is_auto_generated?: boolean | null
          metoda_plata?: string | null
          parcela_id?: string | null
          document_tip?: string | null
          document_nr?: string | null
          regula_recurenta_id?: string | null
          suma_lei?: number
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cheltuieli_diverse_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cheltuieli_diverse_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cheltuieli_recurente: {
        Row: {
          an: number
          categorie: string
          client_sync_id: string | null
          created_at: string
          created_by: string | null
          descriere: string
          furnizor: string | null
          id: string
          mod: string
          suma_anuala: number | null
          tenant_id: string
          updated_at: string
          valori_luni: number[]
        }
        Insert: {
          an: number
          categorie: string
          client_sync_id?: string | null
          created_at?: string
          created_by?: string | null
          descriere: string
          furnizor?: string | null
          id?: string
          mod: string
          suma_anuala?: number | null
          tenant_id: string
          updated_at?: string
          valori_luni: number[]
        }
        Update: {
          an?: number
          categorie?: string
          client_sync_id?: string | null
          created_at?: string
          created_by?: string | null
          descriere?: string
          furnizor?: string | null
          id?: string
          mod?: string
          suma_anuala?: number | null
          tenant_id?: string
          updated_at?: string
          valori_luni?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "cheltuieli_recurente_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      clienti: {
        Row: {
          adresa: string | null
          created_at: string
          created_by: string | null
          data_origin: string | null
          demo_seed_id: string | null
          email: string | null
          google_etag: string | null
          google_resource_name: string | null
          id: string
          id_client: string
          latitudine: number | null
          locatie_precizie_m: number | null
          locatie_salvata_la: string | null
          longitudine: number | null
          nume_client: string
          observatii: string | null
          pret_negociat_lei_kg: number | null
          telefon: string | null
          tenant_id: string
          tip: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          adresa?: string | null
          created_at?: string
          created_by?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          email?: string | null
          google_etag?: string | null
          google_resource_name?: string | null
          id?: string
          id_client: string
          latitudine?: number | null
          locatie_precizie_m?: number | null
          locatie_salvata_la?: string | null
          longitudine?: number | null
          nume_client: string
          observatii?: string | null
          pret_negociat_lei_kg?: number | null
          telefon?: string | null
          tenant_id?: string
          tip?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          adresa?: string | null
          created_at?: string
          created_by?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          email?: string | null
          google_etag?: string | null
          google_resource_name?: string | null
          id?: string
          id_client?: string
          latitudine?: number | null
          locatie_precizie_m?: number | null
          locatie_salvata_la?: string | null
          longitudine?: number | null
          nume_client?: string
          observatii?: string | null
          pret_negociat_lei_kg?: number | null
          telefon?: string | null
          tenant_id?: string
          tip?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clienti_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      clienti_merge_audit: {
        Row: {
          comenzi_migrated: number
          id: string
          merged_at: string
          merged_by: string | null
          orphan_client_id: string
          orphan_nume_client: string | null
          orphan_telefon: string | null
          principal_client_id: string
          principal_telefon: string | null
          tenant_id: string
          vanzari_butasi_migrated: number
          vanzari_migrated: number
        }
        Insert: {
          comenzi_migrated?: number
          id?: string
          merged_at?: string
          merged_by?: string | null
          orphan_client_id: string
          orphan_nume_client?: string | null
          orphan_telefon?: string | null
          principal_client_id: string
          principal_telefon?: string | null
          tenant_id: string
          vanzari_butasi_migrated?: number
          vanzari_migrated?: number
        }
        Update: {
          comenzi_migrated?: number
          id?: string
          merged_at?: string
          merged_by?: string | null
          orphan_client_id?: string
          orphan_nume_client?: string | null
          orphan_telefon?: string | null
          principal_client_id?: string
          principal_telefon?: string | null
          tenant_id?: string
          vanzari_butasi_migrated?: number
          vanzari_migrated?: number
        }
        Relationships: [
          {
            foreignKeyName: "clienti_merge_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      comenzi: {
        Row: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        Insert: {
          canal_confirmare?: string | null
          cantitate_kg: number
          client_id?: string | null
          client_nume_manual?: string | null
          cost_livrare?: number
          created_at?: string
          created_by?: string | null
          customer_snapshot?: Json | null
          data_comanda?: string
          data_livrare: string
          data_origin?: string | null
          demo_seed_id?: string | null
          dup_phone_warning?: string | null
          id?: string
          last_call_status?: string | null
          linked_vanzare_id?: string | null
          locatie_livrare?: string | null
          note_interne?: string | null
          numar_comanda_scurt?: string | null
          observatii?: string | null
          order_kind?: string
          ordine_livrare?: number | null
          parent_comanda_id?: string | null
          pret_per_kg: number
          prioritara?: boolean
          produs_id?: string | null
          status?: string
          stock_deducted?: boolean
          telefon?: string | null
          tenant_id: string
          total?: number
          updated_at?: string
          updated_by?: string | null
          whatsapp_consent?: boolean
        }
        Update: {
          canal_confirmare?: string | null
          cantitate_kg?: number
          client_id?: string | null
          client_nume_manual?: string | null
          cost_livrare?: number
          created_at?: string
          created_by?: string | null
          customer_snapshot?: Json | null
          data_comanda?: string
          data_livrare?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          dup_phone_warning?: string | null
          id?: string
          last_call_status?: string | null
          linked_vanzare_id?: string | null
          locatie_livrare?: string | null
          note_interne?: string | null
          numar_comanda_scurt?: string | null
          observatii?: string | null
          order_kind?: string
          ordine_livrare?: number | null
          parent_comanda_id?: string | null
          pret_per_kg?: number
          prioritara?: boolean
          produs_id?: string | null
          status?: string
          stock_deducted?: boolean
          telefon?: string | null
          tenant_id?: string
          total?: number
          updated_at?: string
          updated_by?: string | null
          whatsapp_consent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "comenzi_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comenzi_linked_vanzare_id_fkey"
            columns: ["linked_vanzare_id"]
            isOneToOne: false
            referencedRelation: "vanzari"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comenzi_linked_vanzare_id_fkey"
            columns: ["linked_vanzare_id"]
            isOneToOne: false
            referencedRelation: "vanzari_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comenzi_parent_comanda_id_fkey"
            columns: ["parent_comanda_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comenzi_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comenzi_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      configurari_parcela_sezon: {
        Row: {
          an: number
          created_at: string
          data_recolta_an1: string | null
          estimare_kg: number | null
          estimare_kg_an1: number | null
          estimare_kg_an2: number | null
          nr_plante_sezon: number | null
          id: string
          parcela_id: string
          sistem_conducere: string | null
          tenant_id: string
          tip_ciclu_soi: string | null
          updated_at: string
        }
        Insert: {
          an: number
          created_at?: string
          id?: string
          data_recolta_an1?: string | null
          estimare_kg?: number | null
          estimare_kg_an1?: number | null
          estimare_kg_an2?: number | null
          nr_plante_sezon?: number | null
          parcela_id: string
          sistem_conducere?: string | null
          tenant_id: string
          tip_ciclu_soi?: string | null
          updated_at?: string
        }
        Update: {
          an?: number
          created_at?: string
          id?: string
          data_recolta_an1?: string | null
          estimare_kg?: number | null
          estimare_kg_an1?: number | null
          estimare_kg_an2?: number | null
          nr_plante_sezon?: number | null
          parcela_id?: string
          sistem_conducere?: string | null
          tenant_id?: string
          tip_ciclu_soi?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "configurari_parcela_sezon_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "configurari_parcela_sezon_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "configurari_parcela_sezon_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_events: {
        Row: {
          canal: string
          created_at: string | null
          granted_at: string | null
          id: string
          ip_address: string | null
          order_id: string | null
          phone: string
          revoked_at: string | null
          scope: string
          tenant_context: string | null
          user_agent: string | null
        }
        Insert: {
          canal: string
          created_at?: string | null
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          order_id?: string | null
          phone: string
          revoked_at?: string | null
          scope?: string
          tenant_context?: string | null
          user_agent?: string | null
        }
        Update: {
          canal?: string
          created_at?: string | null
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          order_id?: string | null
          phone?: string
          revoked_at?: string | null
          scope?: string
          tenant_context?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
        ]
      }
      crop_varieties: {
        Row: {
          created_at: string
          crop_id: string
          id: string
          name: string
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          crop_id: string
          id?: string
          name: string
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          crop_id?: string
          id?: string
          name?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crop_varieties_crop_id_fkey"
            columns: ["crop_id"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crop_varieties_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      crops: {
        Row: {
          cod: string
          created_at: string
          grup_biologic: string | null
          id: string
          name: string
          tenant_id: string | null
          unit_type: string
        }
        Insert: {
          cod: string
          created_at?: string
          grup_biologic?: string | null
          id?: string
          name: string
          tenant_id?: string | null
          unit_type: string
        }
        Update: {
          cod?: string
          created_at?: string
          grup_biologic?: string | null
          id?: string
          name?: string
          tenant_id?: string | null
          unit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "crops_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      culegatori: {
        Row: {
          created_at: string | null
          data_angajare: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_culegator: string
          nume_prenume: string
          observatii: string | null
          status_activ: boolean | null
          tarif_lei_kg: number | null
          telefon: string | null
          tenant_id: string | null
          tip_angajare: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data_angajare?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_culegator: string
          nume_prenume: string
          observatii?: string | null
          status_activ?: boolean | null
          tarif_lei_kg?: number | null
          telefon?: string | null
          tenant_id?: string | null
          tip_angajare?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_angajare?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_culegator?: string
          nume_prenume?: string
          observatii?: string | null
          status_activ?: boolean | null
          tarif_lei_kg?: number | null
          telefon?: string | null
          tenant_id?: string | null
          tip_angajare?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "culegatori_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      culture_stage_logs: {
        Row: {
          created_at: string
          cultura_id: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          etapa: string
          id: string
          observatii: string | null
          tenant_id: string
          unitate_id: string
        }
        Insert: {
          created_at?: string
          cultura_id?: string | null
          data: string
          data_origin?: string | null
          demo_seed_id?: string | null
          etapa: string
          id?: string
          observatii?: string | null
          tenant_id: string
          unitate_id: string
        }
        Update: {
          created_at?: string
          cultura_id?: string | null
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          etapa?: string
          id?: string
          observatii?: string | null
          tenant_id?: string
          unitate_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "culture_stage_logs_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "culture_stage_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "culture_stage_logs_unitate_id_fkey"
            columns: ["unitate_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "culture_stage_logs_unitate_id_fkey"
            columns: ["unitate_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
        ]
      }
      culturi: {
        Row: {
          activa: boolean
          created_at: string
          data_desfiintare: string | null
          data_origin: string | null
          data_plantarii: string | null
          demo_seed_id: string | null
          distanta_intre_randuri: number | null
          id: string
          interval_tratament_zile: number | null
          motiv_desfiintare: string | null
          nr_plante: number | null
          nr_randuri: number | null
          observatii: string | null
          sistem_irigare: string | null
          soi: string | null
          solar_id: string
          stadiu: string
          suprafata_ocupata: number | null
          tenant_id: string
          tip_planta: string
          updated_at: string
        }
        Insert: {
          activa?: boolean
          created_at?: string
          data_desfiintare?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          distanta_intre_randuri?: number | null
          id?: string
          interval_tratament_zile?: number | null
          motiv_desfiintare?: string | null
          nr_plante?: number | null
          nr_randuri?: number | null
          observatii?: string | null
          sistem_irigare?: string | null
          soi?: string | null
          solar_id: string
          stadiu?: string
          suprafata_ocupata?: number | null
          tenant_id: string
          tip_planta: string
          updated_at?: string
        }
        Update: {
          activa?: boolean
          created_at?: string
          data_desfiintare?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          distanta_intre_randuri?: number | null
          id?: string
          interval_tratament_zile?: number | null
          motiv_desfiintare?: string | null
          nr_plante?: number | null
          nr_randuri?: number | null
          observatii?: string | null
          sistem_irigare?: string | null
          soi?: string | null
          solar_id?: string
          stadiu?: string
          suprafata_ocupata?: number | null
          tenant_id?: string
          tip_planta?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "culturi_solar_id_fkey"
            columns: ["solar_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "culturi_solar_id_fkey"
            columns: ["solar_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "culturi_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      erori_client: {
        Row: {
          amprenta: string
          browser: string | null
          build: string | null
          created_at: string
          id: string
          mesaj: string
          pagina: string
          sesiune: string
          stack: string | null
          sursa: string
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          amprenta: string
          browser?: string | null
          build?: string | null
          created_at?: string
          id?: string
          mesaj: string
          pagina?: string
          sesiune: string
          stack?: string | null
          sursa: string
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          amprenta?: string
          browser?: string | null
          build?: string | null
          created_at?: string
          id?: string
          mesaj?: string
          pagina?: string
          sesiune?: string
          stack?: string | null
          sursa?: string
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      etape_cultura: {
        Row: {
          created_at: string
          cultura_id: string
          data_etapa: string
          etapa: string
          id: string
          observatii: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          cultura_id: string
          data_etapa?: string
          etapa: string
          id?: string
          observatii?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          cultura_id?: string
          data_etapa?: string
          etapa?: string
          id?: string
          observatii?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etape_cultura_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etape_cultura_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      evenimente_vizitatori: {
        Row: {
          created_at: string
          eveniment: string
          pagina: string | null
          referrer: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          vizitator_id: string
          zi: string
        }
        Insert: {
          created_at?: string
          eveniment: string
          pagina?: string | null
          referrer?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vizitator_id: string
          zi?: string
        }
        Update: {
          created_at?: string
          eveniment?: string
          pagina?: string | null
          referrer?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vizitator_id?: string
          zi?: string
        }
        Relationships: []
      }
      farm_invites: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          invitee_name: string | null
          invitee_phone: string | null
          modules_access: Json
          tenant_id: string
          token: string
          used_at: string | null
          used_by_user_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          invitee_name?: string | null
          invitee_phone?: string | null
          modules_access?: Json
          tenant_id: string
          token: string
          used_at?: string | null
          used_by_user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          invitee_name?: string | null
          invitee_phone?: string | null
          modules_access?: Json
          tenant_id?: string
          token?: string
          used_at?: string | null
          used_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_invites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_members: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invite_token: string | null
          invite_used_at: string | null
          is_active: boolean
          modules_access: Json
          name: string
          phone: string | null
          role: string
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_token?: string | null
          invite_used_at?: string | null
          is_active?: boolean
          modules_access?: Json
          name: string
          phone?: string | null
          role: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_token?: string | null
          invite_used_at?: string | null
          is_active?: boolean
          modules_access?: Json
          name?: string
          phone?: string | null
          role?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      farmer_legal_docs: {
        Row: {
          certificate_expiry: string | null
          certificate_number: string | null
          certificate_photo_url: string | null
          certificate_series: string | null
          created_at: string
          cui: string | null
          registru_denumire: string | null
          adresa_sediu: string | null
          full_name: string | null
          legal_accepted_at: string | null
          legal_docs_complete: boolean | null
          legal_type: Database["public"]["Enums"]["farmer_legal_type"] | null
          locality: string | null
          phone: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          certificate_expiry?: string | null
          certificate_number?: string | null
          certificate_photo_url?: string | null
          certificate_series?: string | null
          created_at?: string
          cui?: string | null
          registru_denumire?: string | null
          adresa_sediu?: string | null
          full_name?: string | null
          legal_accepted_at?: string | null
          legal_docs_complete?: boolean | null
          legal_type?: Database["public"]["Enums"]["farmer_legal_type"] | null
          locality?: string | null
          phone?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          certificate_expiry?: string | null
          certificate_number?: string | null
          certificate_photo_url?: string | null
          certificate_series?: string | null
          created_at?: string
          cui?: string | null
          registru_denumire?: string | null
          adresa_sediu?: string | null
          full_name?: string | null
          legal_accepted_at?: string | null
          legal_docs_complete?: boolean | null
          legal_type?: Database["public"]["Enums"]["farmer_legal_type"] | null
          locality?: string | null
          phone?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farmer_legal_docs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      farmer_weekly_summary_runs: {
        Row: {
          created_at: string
          tenant_id: string
          week_end: string
          week_start: string
        }
        Insert: {
          created_at?: string
          tenant_id: string
          week_end: string
          week_start: string
        }
        Update: {
          created_at?: string
          tenant_id?: string
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "farmer_weekly_summary_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          page_url: string | null
          rating: number
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          page_url?: string | null
          rating: number
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          page_url?: string | null
          rating?: number
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_utilizatori: {
        Row: {
          created_at: string
          mesaj: string | null
          pot_suna: boolean | null
          stare: string
          telefon: string | null
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          mesaj?: string | null
          pot_suna?: boolean | null
          stare: string
          telefon?: string | null
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          mesaj?: string | null
          pot_suna?: boolean | null
          stare?: string
          telefon?: string | null
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      integrations_google_contacts: {
        Row: {
          access_token: string | null
          connected_email: string | null
          created_at: string
          id: string
          last_sync_at: string | null
          refresh_token: string | null
          scope: string | null
          sync_enabled: boolean
          sync_token: string | null
          sync_window: string
          tenant_id: string
          token_expires_at: string | null
          updated_at: string
          user_email: string
          user_id: string
        }
        Insert: {
          access_token?: string | null
          connected_email?: string | null
          created_at?: string
          id?: string
          last_sync_at?: string | null
          refresh_token?: string | null
          scope?: string | null
          sync_enabled?: boolean
          sync_token?: string | null
          sync_window?: string
          tenant_id: string
          token_expires_at?: string | null
          updated_at?: string
          user_email: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          connected_email?: string | null
          created_at?: string
          id?: string
          last_sync_at?: string | null
          refresh_token?: string | null
          scope?: string | null
          sync_enabled?: boolean
          sync_token?: string | null
          sync_window?: string
          tenant_id?: string
          token_expires_at?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_google_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      investitii: {
        Row: {
          categorie: string | null
          created_at: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          descriere: string | null
          document_url: string | null
          document_tip: string | null
          document_nr: string | null
          metoda_plata: string | null
          furnizor: string | null
          id: string
          id_investitie: string
          parcela_id: string | null
          suma_lei: number
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          categorie?: string | null
          created_at?: string | null
          data: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          document_url?: string | null
          document_tip?: string | null
          document_nr?: string | null
          metoda_plata?: string | null
          furnizor?: string | null
          id?: string
          id_investitie: string
          parcela_id?: string | null
          suma_lei: number
          tenant_id?: string
          updated_at?: string | null
        }
        Update: {
          categorie?: string | null
          created_at?: string | null
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          document_url?: string | null
          document_tip?: string | null
          document_nr?: string | null
          metoda_plata?: string | null
          furnizor?: string | null
          id?: string
          id_investitie?: string
          parcela_id?: string | null
          suma_lei?: number
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "investitii_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investitii_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investitii_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_log: {
        Row: {
          canal: string
          created_at: string | null
          destinatar_phone: string
          id: string
          order_id: string | null
          provider: string | null
          provider_message_id: string | null
          provider_response: Json | null
          sent_at: string | null
          status: string
          tip_mesaj: string
        }
        Insert: {
          canal: string
          created_at?: string | null
          destinatar_phone: string
          id?: string
          order_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          provider_response?: Json | null
          sent_at?: string | null
          status?: string
          tip_mesaj: string
        }
        Update: {
          canal?: string
          created_at?: string | null
          destinatar_phone?: string
          id?: string
          order_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          provider_response?: Json | null
          sent_at?: string | null
          status?: string
          tip_mesaj?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
        ]
      }
      meteo_cache: {
        Row: {
          current_description: string | null
          current_humidity: number | null
          current_icon: string | null
          current_temp: number | null
          current_wind_speed: number | null
          data_fetch: string
          date_expiry: string
          forecast_tomorrow_icon: string | null
          forecast_tomorrow_pop: number | null
          forecast_tomorrow_temp_max: number | null
          forecast_tomorrow_temp_min: number | null
          id: string
          lat: number
          lon: number
          raw_json: Json | null
          tenant_id: string
        }
        Insert: {
          current_description?: string | null
          current_humidity?: number | null
          current_icon?: string | null
          current_temp?: number | null
          current_wind_speed?: number | null
          data_fetch?: string
          date_expiry: string
          forecast_tomorrow_icon?: string | null
          forecast_tomorrow_pop?: number | null
          forecast_tomorrow_temp_max?: number | null
          forecast_tomorrow_temp_min?: number | null
          id?: string
          lat: number
          lon: number
          raw_json?: Json | null
          tenant_id: string
        }
        Update: {
          current_description?: string | null
          current_humidity?: number | null
          current_icon?: string | null
          current_temp?: number | null
          current_wind_speed?: number | null
          data_fetch?: string
          date_expiry?: string
          forecast_tomorrow_icon?: string | null
          forecast_tomorrow_pop?: number | null
          forecast_tomorrow_temp_max?: number | null
          forecast_tomorrow_temp_min?: number | null
          id?: string
          lat?: number
          lon?: number
          raw_json?: Json | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meteo_cache_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      miscari_stoc: {
        Row: {
          calitate: string | null
          cantitate_cal1: number
          cantitate_cal2: number
          cantitate_kg: number | null
          created_at: string
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          depozit: string | null
          descriere: string | null
          id: string
          locatie_id: string | null
          observatii: string | null
          produs: string | null
          referinta_id: string | null
          tenant_id: string
          tip: Database["public"]["Enums"]["miscare_stoc_tip_global"] | null
          tip_miscare: string | null
        }
        Insert: {
          calitate?: string | null
          cantitate_cal1?: number
          cantitate_cal2?: number
          cantitate_kg?: number | null
          created_at?: string
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          depozit?: string | null
          descriere?: string | null
          id?: string
          locatie_id?: string | null
          observatii?: string | null
          produs?: string | null
          referinta_id?: string | null
          tenant_id: string
          tip?: Database["public"]["Enums"]["miscare_stoc_tip_global"] | null
          tip_miscare?: string | null
        }
        Update: {
          calitate?: string | null
          cantitate_cal1?: number
          cantitate_cal2?: number
          cantitate_kg?: number | null
          created_at?: string
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          depozit?: string | null
          descriere?: string | null
          id?: string
          locatie_id?: string | null
          observatii?: string | null
          produs?: string | null
          referinta_id?: string | null
          tenant_id?: string
          tip?: Database["public"]["Enums"]["miscare_stoc_tip_global"] | null
          tip_miscare?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "miscari_stoc_locatie_id_fkey"
            columns: ["locatie_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miscari_stoc_locatie_id_fkey"
            columns: ["locatie_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miscari_stoc_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      nomenclatoare: {
        Row: {
          activ: boolean | null
          created_at: string | null
          descriere: string | null
          id: string
          nivel: string | null
          tenant_id: string | null
          tip: string
          updated_at: string | null
          valoare: string
        }
        Insert: {
          activ?: boolean | null
          created_at?: string | null
          descriere?: string | null
          id?: string
          nivel?: string | null
          tenant_id?: string | null
          tip: string
          updated_at?: string | null
          valoare: string
        }
        Update: {
          activ?: boolean | null
          created_at?: string | null
          descriere?: string | null
          id?: string
          nivel?: string | null
          tenant_id?: string | null
          tip?: string
          updated_at?: string | null
          valoare?: string
        }
        Relationships: [
          {
            foreignKeyName: "nomenclatoare_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          data: Json
          entity_id: string | null
          entity_type: string | null
          id: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          data?: Json
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          data?: Json
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      parcele: {
        Row: {
          an_plantare: number
          apare_in_dashboard: boolean
          contribuie_la_productie: boolean
          created_at: string
          created_by: string | null
          cultura: string | null
          data_origin: string | null
          data_plantarii: string | null
          demo_seed_id: string | null
          distanta_intre_randuri: number | null
          gps_lat: number | null
          gps_lng: number | null
          id: string
          id_parcela: string
          latitudine: number | null
          longitudine: number | null
          nr_plante: number | null
          nr_randuri: number | null
          nume_parcela: string
          observatii: string | null
          rol: string
          sistem_irigare: string | null
          soi: string | null
          soi_plantat: string | null
          stadiu: string
          status: string | null
          status_operational: string
          suprafata_m2: number
          tenant_id: string
          tip_fruct: string | null
          tip_unitate: string
          updated_at: string
          updated_by: string | null
          // Migrarea 20261121160000 (neaplicată încă): opțional până la regenerarea tipurilor.
          volum_solutie_l?: number | null
        }
        Insert: {
          an_plantare: number
          apare_in_dashboard?: boolean
          contribuie_la_productie?: boolean
          created_at?: string
          created_by?: string | null
          cultura?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          distanta_intre_randuri?: number | null
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string
          id_parcela: string
          latitudine?: number | null
          longitudine?: number | null
          nr_plante?: number | null
          nr_randuri?: number | null
          nume_parcela: string
          observatii?: string | null
          rol?: string
          sistem_irigare?: string | null
          soi?: string | null
          soi_plantat?: string | null
          stadiu?: string
          status?: string | null
          status_operational?: string
          suprafata_m2: number
          tenant_id?: string
          tip_fruct?: string | null
          tip_unitate?: string
          updated_at?: string
          updated_by?: string | null
          volum_solutie_l?: number | null
        }
        Update: {
          an_plantare?: number
          apare_in_dashboard?: boolean
          contribuie_la_productie?: boolean
          created_at?: string
          created_by?: string | null
          cultura?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          distanta_intre_randuri?: number | null
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string
          id_parcela?: string
          latitudine?: number | null
          longitudine?: number | null
          nr_plante?: number | null
          nr_randuri?: number | null
          nume_parcela?: string
          observatii?: string | null
          rol?: string
          sistem_irigare?: string | null
          soi?: string | null
          soi_plantat?: string | null
          stadiu?: string
          status?: string | null
          status_operational?: string
          suprafata_m2?: number
          tenant_id?: string
          tip_fruct?: string | null
          tip_unitate?: string
          updated_at?: string
          updated_by?: string | null
          volum_solutie_l?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "parcele_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      parcele_planuri: {
        Row: {
          activ: boolean
          an: number
          created_at: string
          id: string
          parcela_id: string
          plan_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          activ?: boolean
          an: number
          created_at?: string
          id?: string
          parcela_id: string
          plan_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          activ?: boolean
          an?: number
          created_at?: string
          id?: string
          parcela_id?: string
          plan_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parcele_planuri_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcele_planuri_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcele_planuri_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "planuri_tratament"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcele_planuri_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      planuri_template: {
        Row: {
          activ: boolean
          cod: string
          cohort: string | null
          created_at: string
          cultura_tip: string
          descriere: string | null
          durata_sezon_estimata: string | null
          id: string
          nr_interventii: number
          nume: string
          ordine: number
          updated_at: string
        }
        Insert: {
          activ?: boolean
          cod: string
          cohort?: string | null
          created_at?: string
          cultura_tip: string
          descriere?: string | null
          durata_sezon_estimata?: string | null
          id?: string
          nr_interventii?: number
          nume: string
          ordine?: number
          updated_at?: string
        }
        Update: {
          activ?: boolean
          cod?: string
          cohort?: string | null
          created_at?: string
          cultura_tip?: string
          descriere?: string | null
          durata_sezon_estimata?: string | null
          id?: string
          nr_interventii?: number
          nume?: string
          ordine?: number
          updated_at?: string
        }
        Relationships: []
      }
      planuri_template_linii: {
        Row: {
          cohort_trigger: string | null
          fereastra_end_offset_zile: number | null
          fereastra_start_offset_zile: number | null
          id: string
          interval_repetare_zile: number | null
          metoda_aplicare: string | null
          numar_repetari_max: number | null
          observatii: string | null
          ordine: number
          produs_sugerat_doza_text: string | null
          produs_sugerat_nume: string | null
          produs_sugerat_substanta: string | null
          regula_repetare: string
          scop: string
          stadiu_trigger: string
          template_id: string
          tip_interventie: string | null
        }
        Insert: {
          cohort_trigger?: string | null
          fereastra_end_offset_zile?: number | null
          fereastra_start_offset_zile?: number | null
          id?: string
          interval_repetare_zile?: number | null
          metoda_aplicare?: string | null
          numar_repetari_max?: number | null
          observatii?: string | null
          ordine: number
          produs_sugerat_doza_text?: string | null
          produs_sugerat_nume?: string | null
          produs_sugerat_substanta?: string | null
          regula_repetare?: string
          scop: string
          stadiu_trigger: string
          template_id: string
          tip_interventie?: string | null
        }
        Update: {
          cohort_trigger?: string | null
          fereastra_end_offset_zile?: number | null
          fereastra_start_offset_zile?: number | null
          id?: string
          interval_repetare_zile?: number | null
          metoda_aplicare?: string | null
          numar_repetari_max?: number | null
          observatii?: string | null
          ordine?: number
          produs_sugerat_doza_text?: string | null
          produs_sugerat_nume?: string | null
          produs_sugerat_substanta?: string | null
          regula_repetare?: string
          scop?: string
          stadiu_trigger?: string
          template_id?: string
          tip_interventie?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planuri_template_linii_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "planuri_template"
            referencedColumns: ["id"]
          },
        ]
      }
      planuri_tratament: {
        Row: {
          activ: boolean
          arhivat: boolean
          created_at: string
          created_by: string | null
          cultura_tip: string
          descriere: string | null
          id: string
          nume: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          activ?: boolean
          arhivat?: boolean
          created_at?: string
          created_by?: string | null
          cultura_tip: string
          descriere?: string | null
          id?: string
          nume: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activ?: boolean
          arhivat?: boolean
          created_at?: string
          created_by?: string | null
          cultura_tip?: string
          descriere?: string | null
          id?: string
          nume?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planuri_tratament_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      planuri_tratament_linie_produse: {
        Row: {
          cantitate_text: string | null
          created_at: string
          doza_l_per_ha: number | null
          doza_ml_per_hl: number | null
          frac_irac_snapshot: string | null
          id: string
          observatii: string | null
          ordine: number
          phi_zile_snapshot: number | null
          plan_linie_id: string
          produs_id: string | null
          produs_nume_manual: string | null
          produs_nume_snapshot: string
          substanta_activa_snapshot: string | null
          tenant_id: string
          tip_snapshot: string | null
          updated_at: string
        }
        Insert: {
          cantitate_text?: string | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          frac_irac_snapshot?: string | null
          id?: string
          observatii?: string | null
          ordine: number
          phi_zile_snapshot?: number | null
          plan_linie_id: string
          produs_id?: string | null
          produs_nume_manual?: string | null
          produs_nume_snapshot: string
          substanta_activa_snapshot?: string | null
          tenant_id: string
          tip_snapshot?: string | null
          updated_at?: string
        }
        Update: {
          cantitate_text?: string | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          frac_irac_snapshot?: string | null
          id?: string
          observatii?: string | null
          ordine?: number
          phi_zile_snapshot?: number | null
          plan_linie_id?: string
          produs_id?: string | null
          produs_nume_manual?: string | null
          produs_nume_snapshot?: string
          substanta_activa_snapshot?: string | null
          tenant_id?: string
          tip_snapshot?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planuri_tratament_linie_produse_plan_linie_id_fkey"
            columns: ["plan_linie_id"]
            isOneToOne: false
            referencedRelation: "planuri_tratament_linii"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planuri_tratament_linie_produse_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse_fitosanitare"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planuri_tratament_linie_produse_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      planuri_tratament_linii: {
        Row: {
          cohort_trigger: string | null
          created_at: string
          doza_l_per_ha: number | null
          doza_ml_per_hl: number | null
          fereastra_end_offset_zile: number | null
          fereastra_start_offset_zile: number | null
          id: string
          interval_repetare_zile: number | null
          metoda_aplicare: string | null
          motiv_adaugare: string | null
          numar_repetari_max: number | null
          observatii: string | null
          ordine: number
          plan_id: string
          produs_id: string | null
          produs_nume_manual: string | null
          regula_repetare: string
          scop: string | null
          stadiu_trigger: string
          sursa_linie: string
          tenant_id: string
          tip_interventie: string | null
          updated_at: string
        }
        Insert: {
          cohort_trigger?: string | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          fereastra_end_offset_zile?: number | null
          fereastra_start_offset_zile?: number | null
          id?: string
          interval_repetare_zile?: number | null
          metoda_aplicare?: string | null
          motiv_adaugare?: string | null
          numar_repetari_max?: number | null
          observatii?: string | null
          ordine: number
          plan_id: string
          produs_id?: string | null
          produs_nume_manual?: string | null
          regula_repetare?: string
          scop?: string | null
          stadiu_trigger: string
          sursa_linie?: string
          tenant_id: string
          tip_interventie?: string | null
          updated_at?: string
        }
        Update: {
          cohort_trigger?: string | null
          created_at?: string
          doza_l_per_ha?: number | null
          doza_ml_per_hl?: number | null
          fereastra_end_offset_zile?: number | null
          fereastra_start_offset_zile?: number | null
          id?: string
          interval_repetare_zile?: number | null
          metoda_aplicare?: string | null
          motiv_adaugare?: string | null
          numar_repetari_max?: number | null
          observatii?: string | null
          ordine?: number
          plan_id?: string
          produs_id?: string | null
          produs_nume_manual?: string | null
          regula_repetare?: string
          scop?: string | null
          stadiu_trigger?: string
          sursa_linie?: string
          tenant_id?: string
          tip_interventie?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planuri_tratament_linii_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "planuri_tratament"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planuri_tratament_linii_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse_fitosanitare"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planuri_tratament_linii_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      produse: {
        Row: {
          alergeni: string | null
          approximate_weight: string | null
          assoc_alergeni: string | null
          assoc_ingrediente: string | null
          assoc_pastrare: string | null
          assoc_tip_produs: string | null
          assoc_valabilitate: string | null
          association_category: string | null
          association_listed: boolean
          association_price: number | null
          categorie: string
          conditii_pastrare: string | null
          created_at: string
          data_origin: string | null
          demo_seed_id: string | null
          descriere: string | null
          farmer_id: string | null
          gramaj_per_unitate: number | null
          id: string
          ingrediente: string | null
          moneda: string
          nume: string
          poza_1_url: string | null
          poza_2_url: string | null
          pret_unitar: number | null
          status: string
          tenant_id: string
          termen_valabilitate: string | null
          tip_produs: string | null
          unitate_vanzare: string
          updated_at: string
        }
        Insert: {
          alergeni?: string | null
          approximate_weight?: string | null
          assoc_alergeni?: string | null
          assoc_ingrediente?: string | null
          assoc_pastrare?: string | null
          assoc_tip_produs?: string | null
          assoc_valabilitate?: string | null
          association_category?: string | null
          association_listed?: boolean
          association_price?: number | null
          categorie?: string
          conditii_pastrare?: string | null
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          farmer_id?: string | null
          gramaj_per_unitate?: number | null
          id?: string
          ingrediente?: string | null
          moneda?: string
          nume: string
          poza_1_url?: string | null
          poza_2_url?: string | null
          pret_unitar?: number | null
          status?: string
          tenant_id: string
          termen_valabilitate?: string | null
          tip_produs?: string | null
          unitate_vanzare?: string
          updated_at?: string
        }
        Update: {
          alergeni?: string | null
          approximate_weight?: string | null
          assoc_alergeni?: string | null
          assoc_ingrediente?: string | null
          assoc_pastrare?: string | null
          assoc_tip_produs?: string | null
          assoc_valabilitate?: string | null
          association_category?: string | null
          association_listed?: boolean
          association_price?: number | null
          categorie?: string
          conditii_pastrare?: string | null
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          descriere?: string | null
          farmer_id?: string | null
          gramaj_per_unitate?: number | null
          id?: string
          ingrediente?: string | null
          moneda?: string
          nume?: string
          poza_1_url?: string | null
          poza_2_url?: string | null
          pret_unitar?: number | null
          status?: string
          tenant_id?: string
          termen_valabilitate?: string | null
          tip_produs?: string | null
          unitate_vanzare?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produse_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      produse_fitosanitare: {
        Row: {
          activ: boolean
          created_at: string
          created_by: string | null
          doza_max_l_per_ha: number | null
          doza_max_ml_per_hl: number | null
          doza_min_l_per_ha: number | null
          doza_min_ml_per_hl: number | null
          frac_irac: string | null
          id: string
          interval_min_aplicari_zile: number | null
          nr_max_aplicari_per_sezon: number | null
          nume_comercial: string
          omologat_culturi: string[] | null
          phi_zile: number | null
          substanta_activa: string
          tenant_id: string | null
          tip: string
          updated_at: string
        }
        Insert: {
          activ?: boolean
          created_at?: string
          created_by?: string | null
          doza_max_l_per_ha?: number | null
          doza_max_ml_per_hl?: number | null
          doza_min_l_per_ha?: number | null
          doza_min_ml_per_hl?: number | null
          frac_irac?: string | null
          id?: string
          interval_min_aplicari_zile?: number | null
          nr_max_aplicari_per_sezon?: number | null
          nume_comercial: string
          omologat_culturi?: string[] | null
          phi_zile?: number | null
          substanta_activa: string
          tenant_id?: string | null
          tip: string
          updated_at?: string
        }
        Update: {
          activ?: boolean
          created_at?: string
          created_by?: string | null
          doza_max_l_per_ha?: number | null
          doza_max_ml_per_hl?: number | null
          doza_min_l_per_ha?: number | null
          doza_min_ml_per_hl?: number | null
          frac_irac?: string | null
          id?: string
          interval_min_aplicari_zile?: number | null
          nr_max_aplicari_per_sezon?: number | null
          nume_comercial?: string
          omologat_culturi?: string[] | null
          phi_zile?: number | null
          substanta_activa?: string
          tenant_id?: string | null
          tip?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produse_fitosanitare_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ai_messages_count: number
          created_at: string
          dashboard_layout: Json | null
          exclude_from_analytics: boolean
          hide_onboarding: boolean
          id: string
          is_superadmin: boolean
          last_ai_usage_date: string | null
          phone: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          ai_messages_count?: number
          created_at?: string
          dashboard_layout?: Json | null
          exclude_from_analytics?: boolean
          hide_onboarding?: boolean
          id: string
          is_superadmin?: boolean
          last_ai_usage_date?: string | null
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          ai_messages_count?: number
          created_at?: string
          dashboard_layout?: Json | null
          exclude_from_analytics?: boolean
          hide_onboarding?: boolean
          id?: string
          is_superadmin?: boolean
          last_ai_usage_date?: string | null
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_fk"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          keys_auth: string
          keys_p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          keys_auth: string
          keys_p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          keys_auth?: string
          keys_p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recoltari: {
        Row: {
          cantitate_kg: number
          client_sync_id: string
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          culegator_id: string | null
          cultura_id: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_recoltare: string
          kg_cal1: number
          kg_cal2: number
          observatii: string | null
          parcela_id: string | null
          pret_lei_pe_kg_snapshot: number
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          valoare_munca_lei: number
        }
        Insert: {
          cantitate_kg?: number
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          culegator_id?: string | null
          cultura_id?: string | null
          data: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_recoltare: string
          kg_cal1?: number
          kg_cal2?: number
          observatii?: string | null
          parcela_id?: string | null
          pret_lei_pe_kg_snapshot?: number
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          valoare_munca_lei?: number
        }
        Update: {
          cantitate_kg?: number
          client_sync_id?: string
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          culegator_id?: string | null
          cultura_id?: string | null
          data?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_recoltare?: string
          kg_cal1?: number
          kg_cal2?: number
          observatii?: string | null
          parcela_id?: string | null
          pret_lei_pe_kg_snapshot?: number
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          valoare_munca_lei?: number
        }
        Relationships: [
          {
            foreignKeyName: "recoltari_culegator_id_fkey"
            columns: ["culegator_id"]
            isOneToOne: false
            referencedRelation: "culegatori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recoltari_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recoltari_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recoltari_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recoltari_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reguli_recomandare_platforma: {
        Row: {
          activ: boolean
          cod: string
          cohort: string | null
          created_at: string
          cultura_tip: string
          descriere: string | null
          fenofaza: string
          id: string
          luni_active: number[] | null
          metoda_aplicare: string
          prioritate: number
          produs_sugerat_doza_text: string | null
          produs_sugerat_nume: string | null
          sursa: string | null
          tip_interventie: string | null
          titlu: string
          updated_at: string
        }
        Insert: {
          activ?: boolean
          cod: string
          cohort?: string | null
          created_at?: string
          cultura_tip: string
          descriere?: string | null
          fenofaza: string
          id?: string
          luni_active?: number[] | null
          metoda_aplicare: string
          prioritate?: number
          produs_sugerat_doza_text?: string | null
          produs_sugerat_nume?: string | null
          sursa?: string | null
          tip_interventie?: string | null
          titlu: string
          updated_at?: string
        }
        Update: {
          activ?: boolean
          cod?: string
          cohort?: string | null
          created_at?: string
          cultura_tip?: string
          descriere?: string | null
          fenofaza?: string
          id?: string
          luni_active?: number[] | null
          metoda_aplicare?: string
          prioritate?: number
          produs_sugerat_doza_text?: string | null
          produs_sugerat_nume?: string | null
          sursa?: string | null
          tip_interventie?: string | null
          titlu?: string
          updated_at?: string
        }
        Relationships: []
      }
      shop_campaign_adjustments: {
        Row: {
          campaign_id: string
          created_at: string
          created_by: string | null
          delta: number
          id: string
          reason: string
        }
        Insert: {
          campaign_id: string
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          reason: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_campaign_adjustments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "shop_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_campaign_milestone_rewards: {
        Row: {
          campaign_id: string
          created_at: string
          id: string
          milestone_id: string
          order_id: string
          reward_label: string
          status: string
        }
        Insert: {
          campaign_id: string
          created_at?: string
          id?: string
          milestone_id: string
          order_id: string
          reward_label: string
          status?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          id?: string
          milestone_id?: string
          order_id?: string
          reward_label?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_campaign_milestone_rewards_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "shop_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_campaign_milestone_rewards_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "shop_campaign_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_campaign_milestone_rewards_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_campaign_milestones: {
        Row: {
          campaign_id: string
          id: string
          reached: boolean
          reached_at: string | null
          reached_by_order_id: string | null
          reward_label: string
          threshold: number
        }
        Insert: {
          campaign_id: string
          id?: string
          reached?: boolean
          reached_at?: string | null
          reached_by_order_id?: string | null
          reward_label: string
          threshold: number
        }
        Update: {
          campaign_id?: string
          id?: string
          reached?: boolean
          reached_at?: string | null
          reached_by_order_id?: string | null
          reward_label?: string
          threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_campaign_milestones_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "shop_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_campaign_milestones_reached_by_order_id_fkey"
            columns: ["reached_by_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_campaigns: {
        Row: {
          created_at: string
          current_count: number
          ends_at: string | null
          id: string
          slug: string
          starts_at: string
          status: string
          target_qty: number
          tenant_id: string
          title: string
        }
        Insert: {
          created_at?: string
          current_count?: number
          ends_at?: string | null
          id?: string
          slug: string
          starts_at?: string
          status?: string
          target_qty: number
          tenant_id: string
          title: string
        }
        Update: {
          created_at?: string
          current_count?: number
          ends_at?: string | null
          id?: string
          slug?: string
          starts_at?: string
          status?: string
          target_qty?: number
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_campaigns_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_customers: {
        Row: {
          acquisition_source: string | null
          avg_order_value_lei: number | null
          created_at: string | null
          default_delivery_address: string | null
          default_delivery_city: string | null
          default_delivery_mode: string | null
          email: string | null
          first_order_at: string | null
          id: string
          last_order_at: string | null
          name: string | null
          order_count: number | null
          phone: string
          tenant_id: string | null
          total_value_lei: number | null
          updated_at: string | null
        }
        Insert: {
          acquisition_source?: string | null
          avg_order_value_lei?: number | null
          created_at?: string | null
          default_delivery_address?: string | null
          default_delivery_city?: string | null
          default_delivery_mode?: string | null
          email?: string | null
          first_order_at?: string | null
          id?: string
          last_order_at?: string | null
          name?: string | null
          order_count?: number | null
          phone: string
          tenant_id?: string | null
          total_value_lei?: number | null
          updated_at?: string | null
        }
        Update: {
          acquisition_source?: string | null
          avg_order_value_lei?: number | null
          created_at?: string | null
          default_delivery_address?: string | null
          default_delivery_city?: string | null
          default_delivery_mode?: string | null
          email?: string | null
          first_order_at?: string | null
          id?: string
          last_order_at?: string | null
          name?: string | null
          order_count?: number | null
          phone?: string
          tenant_id?: string | null
          total_value_lei?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_interest_list: {
        Row: {
          created_at: string | null
          id: string
          name: string | null
          notified_at: string | null
          phone: string
          product_name: string | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name?: string | null
          notified_at?: string | null
          phone: string
          product_name?: string | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string | null
          notified_at?: string | null
          phone?: string
          product_name?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_interest_list_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_notify_requests: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          id: string
          notified_at: string | null
          product_id: string
          product_name: string
        }
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          id?: string
          notified_at?: string | null
          product_id: string
          product_name: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          notified_at?: string | null
          product_id?: string
          product_name?: string
        }
        Relationships: []
      }
      shop_order_erp_links: {
        Row: {
          comanda_id: string
          created_at: string
          shop_order_id: string
          tenant_id: string
          weight_snapshot: Json
        }
        Insert: {
          comanda_id: string
          created_at?: string
          shop_order_id: string
          tenant_id: string
          weight_snapshot?: Json
        }
        Update: {
          comanda_id?: string
          created_at?: string
          shop_order_id?: string
          tenant_id?: string
          weight_snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "shop_order_erp_links_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: true
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_erp_links_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: true
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_order_erp_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_orders: {
        Row: {
          campaign_id: string | null
          checkout_response: Json | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string | null
          delivery_city: string | null
          delivery_date: string | null
          delivery_mode: string
          delivery_position: number | null
          delivery_zone: string | null
          id: string
          idempotency_key: string | null
          in_suceava: boolean | null
          items: Json
          needs_confirmation: boolean | null
          notes: string | null
          notified_wa: boolean
          order_kind: string
          status: string
          tenant_id: string | null
          total_lei: number
        }
        Insert: {
          campaign_id?: string | null
          checkout_response?: Json | null
          created_at?: string
          customer_name: string
          customer_phone: string
          delivery_address?: string | null
          delivery_city?: string | null
          delivery_date?: string | null
          delivery_mode: string
          delivery_position?: number | null
          delivery_zone?: string | null
          id?: string
          idempotency_key?: string | null
          in_suceava?: boolean | null
          items: Json
          needs_confirmation?: boolean | null
          notes?: string | null
          notified_wa?: boolean
          order_kind?: string
          status?: string
          tenant_id?: string | null
          total_lei: number
        }
        Update: {
          campaign_id?: string | null
          checkout_response?: Json | null
          created_at?: string
          customer_name?: string
          customer_phone?: string
          delivery_address?: string | null
          delivery_city?: string | null
          delivery_date?: string | null
          delivery_mode?: string
          delivery_position?: number | null
          delivery_zone?: string | null
          id?: string
          idempotency_key?: string | null
          in_suceava?: boolean | null
          items?: Json
          needs_confirmation?: boolean | null
          notes?: string | null
          notified_wa?: boolean
          order_kind?: string
          status?: string
          tenant_id?: string | null
          total_lei?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_orders_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "shop_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_products: {
        Row: {
          available: boolean
          bulk_price_lei: number | null
          bulk_threshold_kg: number | null
          created_at: string
          description: string | null
          id: string
          name: string
          price_lei: number | null
          sort_order: number
          unit_label: string | null
          unit_weight_kg: number | null
        }
        Insert: {
          available?: boolean
          bulk_price_lei?: number | null
          bulk_threshold_kg?: number | null
          created_at?: string
          description?: string | null
          id: string
          name: string
          price_lei?: number | null
          sort_order?: number
          unit_label?: string | null
          unit_weight_kg?: number | null
        }
        Update: {
          available?: boolean
          bulk_price_lei?: number | null
          bulk_threshold_kg?: number | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price_lei?: number | null
          sort_order?: number
          unit_label?: string | null
          unit_weight_kg?: number | null
        }
        Relationships: []
      }
      solar_climate_logs: {
        Row: {
          created_at: string
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          observatii: string | null
          temperatura: number
          tenant_id: string
          umiditate: number
          unitate_id: string
        }
        Insert: {
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          observatii?: string | null
          temperatura: number
          tenant_id: string
          umiditate: number
          unitate_id: string
        }
        Update: {
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          observatii?: string | null
          temperatura?: number
          tenant_id?: string
          umiditate?: number
          unitate_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solar_climate_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solar_climate_logs_unitate_id_fkey"
            columns: ["unitate_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solar_climate_logs_unitate_id_fkey"
            columns: ["unitate_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
        ]
      }
      stadii_fenologice_parcela: {
        Row: {
          an: number
          cohort: string | null
          created_at: string
          created_by: string | null
          data_observata: string
          id: string
          observatii: string | null
          parcela_id: string
          stadiu: string
          sursa: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          an: number
          cohort?: string | null
          created_at?: string
          created_by?: string | null
          data_observata: string
          id?: string
          observatii?: string | null
          parcela_id: string
          stadiu: string
          sursa: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          an?: number
          cohort?: string | null
          created_at?: string
          created_by?: string | null
          data_observata?: string
          id?: string
          observatii?: string | null
          parcela_id?: string
          stadiu?: string
          sursa?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stadii_fenologice_parcela_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stadii_fenologice_parcela_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stadii_fenologice_parcela_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reservations: {
        Row: {
          calitate: string
          cantitate_kg: number
          comanda_id: string | null
          consumed_at: string | null
          depozit: string
          id: string
          linked_vanzare_id: string | null
          locatie_id: string | null
          metadata: Json
          produs: string
          released_at: string | null
          reserved_at: string
          shop_order_id: string | null
          source_type: string
          status: string
          tenant_id: string
        }
        Insert: {
          calitate?: string
          cantitate_kg: number
          comanda_id?: string | null
          consumed_at?: string | null
          depozit?: string
          id?: string
          linked_vanzare_id?: string | null
          locatie_id?: string | null
          metadata?: Json
          produs?: string
          released_at?: string | null
          reserved_at?: string
          shop_order_id?: string | null
          source_type: string
          status?: string
          tenant_id: string
        }
        Update: {
          calitate?: string
          cantitate_kg?: number
          comanda_id?: string | null
          consumed_at?: string | null
          depozit?: string
          id?: string
          linked_vanzare_id?: string | null
          locatie_id?: string | null
          metadata?: Json
          produs?: string
          released_at?: string | null
          reserved_at?: string
          shop_order_id?: string | null
          source_type?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_linked_vanzare_id_fkey"
            columns: ["linked_vanzare_id"]
            isOneToOne: false
            referencedRelation: "vanzari"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_linked_vanzare_id_fkey"
            columns: ["linked_vanzare_id"]
            isOneToOne: false
            referencedRelation: "vanzari_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_locatie_id_fkey"
            columns: ["locatie_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_locatie_id_fkey"
            columns: ["locatie_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_shop_order_id_fkey"
            columns: ["shop_order_id"]
            isOneToOne: false
            referencedRelation: "shop_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      surse_inscriere: {
        Row: {
          created_at: string
          pagina_intrare: string | null
          prima_vizita: string | null
          referrer: string | null
          tenant_id: string | null
          termeni_versiune: string | null
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          vizitator_id: string | null
        }
        Insert: {
          created_at?: string
          pagina_intrare?: string | null
          prima_vizita?: string | null
          referrer?: string | null
          tenant_id?: string | null
          termeni_versiune?: string | null
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vizitator_id?: string | null
        }
        Update: {
          created_at?: string
          pagina_intrare?: string | null
          prima_vizita?: string | null
          referrer?: string | null
          tenant_id?: string | null
          termeni_versiune?: string | null
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          vizitator_id?: string | null
        }
        Relationships: []
      }
      tenant_metrics_daily: {
        Row: {
          created_at: string
          date: string
          id: string
          total_kg_cal1: number
          total_kg_cal2: number
          total_parcele: number
          total_recoltari: number
          total_revenue: number
          total_revenue_lei: number
          total_tenants: number
          total_vanzari: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          total_kg_cal1?: number
          total_kg_cal2?: number
          total_parcele?: number
          total_recoltari?: number
          total_revenue?: number
          total_revenue_lei?: number
          total_tenants?: number
          total_vanzari?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          total_kg_cal1?: number
          total_kg_cal2?: number
          total_parcele?: number
          total_recoltari?: number
          total_revenue?: number
          total_revenue_lei?: number
          total_tenants?: number
          total_vanzari?: number
          updated_at?: string
        }
        Relationships: []
      }
      tenant_settings: {
        Row: {
          acasa_extrasezon_afiseaza: Json | null
          acasa_perioada_mod: string
          created_at: string | null
          extrasezon_amanat_pana: string | null
          extrasezon_inceput_la: string | null
          extrasezon_intrebare_din: string
          id: string
          latitudine_default: number | null
          longitudine_default: number | null
          pret_standard_inceput_lei_kg: number | null
          pret_standard_mediu_lei_kg: number | null
          pret_standard_perioada: string | null
          pret_prag_maxim_lei_kg: number | null
          pret_prag_minim_lei_kg: number | null
          pret_standard_varf_lei_kg: number | null
          tenant_id: string
          updated_at: string | null
          whatsapp_b2b_message: string | null
        }
        Insert: {
          acasa_extrasezon_afiseaza?: Json | null
          acasa_perioada_mod?: string
          created_at?: string | null
          extrasezon_amanat_pana?: string | null
          extrasezon_inceput_la?: string | null
          extrasezon_intrebare_din?: string
          id?: string
          latitudine_default?: number | null
          longitudine_default?: number | null
          pret_standard_inceput_lei_kg?: number | null
          pret_standard_mediu_lei_kg?: number | null
          pret_standard_perioada?: string | null
          pret_prag_maxim_lei_kg?: number | null
          pret_prag_minim_lei_kg?: number | null
          pret_standard_varf_lei_kg?: number | null
          tenant_id: string
          updated_at?: string | null
          whatsapp_b2b_message?: string | null
        }
        Update: {
          acasa_extrasezon_afiseaza?: Json | null
          acasa_perioada_mod?: string
          created_at?: string | null
          extrasezon_amanat_pana?: string | null
          extrasezon_inceput_la?: string | null
          extrasezon_intrebare_din?: string
          id?: string
          latitudine_default?: number | null
          longitudine_default?: number | null
          pret_standard_inceput_lei_kg?: number | null
          pret_standard_mediu_lei_kg?: number | null
          pret_standard_perioada?: string | null
          pret_prag_maxim_lei_kg?: number | null
          pret_prag_minim_lei_kg?: number | null
          pret_standard_varf_lei_kg?: number | null
          tenant_id?: string
          updated_at?: string | null
          whatsapp_b2b_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          contact_phone: string | null
          created_at: string | null
          demo_seed_id: string | null
          demo_seeded: boolean
          demo_seeded_at: string | null
          descriere_publica: string | null
          email_public: string | null
          exclude_from_analytics: boolean
          expires_at: string | null
          facebook: string | null
          id: string
          instagram: string | null
          is_association_approved: boolean
          is_demo: boolean
          localitate: string | null
          logo_url: string | null
          nume_ferma: string
          onboarding_shown_at: string | null
          owner_user_id: string | null
          plan: string | null
          poze_ferma: string[] | null
          program_piata: string | null
          specialitate: string | null
          updated_at: string | null
          website: string | null
          whatsapp: string | null
        }
        Insert: {
          contact_phone?: string | null
          created_at?: string | null
          demo_seed_id?: string | null
          demo_seeded?: boolean
          demo_seeded_at?: string | null
          descriere_publica?: string | null
          email_public?: string | null
          exclude_from_analytics?: boolean
          expires_at?: string | null
          facebook?: string | null
          id?: string
          instagram?: string | null
          is_association_approved?: boolean
          is_demo?: boolean
          localitate?: string | null
          logo_url?: string | null
          nume_ferma: string
          onboarding_shown_at?: string | null
          owner_user_id?: string | null
          plan?: string | null
          poze_ferma?: string[] | null
          program_piata?: string | null
          specialitate?: string | null
          updated_at?: string | null
          website?: string | null
          whatsapp?: string | null
        }
        Update: {
          contact_phone?: string | null
          created_at?: string | null
          demo_seed_id?: string | null
          demo_seeded?: boolean
          demo_seeded_at?: string | null
          descriere_publica?: string | null
          email_public?: string | null
          exclude_from_analytics?: boolean
          expires_at?: string | null
          facebook?: string | null
          id?: string
          instagram?: string | null
          is_association_approved?: boolean
          is_demo?: boolean
          localitate?: string | null
          logo_url?: string | null
          nume_ferma?: string
          onboarding_shown_at?: string | null
          owner_user_id?: string | null
          plan?: string | null
          poze_ferma?: string[] | null
          program_piata?: string | null
          specialitate?: string | null
          updated_at?: string | null
          website?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      vanzari: {
        Row: {
          cantitate_kg: number
          client_id: string | null
          client_sync_id: string
          comanda_id: string | null
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          data: string
          data_incasare: string | null
          data_incasare_partiala: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_vanzare: string
          observatii_ladite: string | null
          pret_lei_kg: number
          produs_id: string | null
          status_plata: string | null
          suma_incasata_partial_lei: number | null
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          cantitate_kg: number
          client_id?: string | null
          client_sync_id?: string
          comanda_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          data: string
          data_incasare?: string | null
          data_incasare_partiala?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_vanzare: string
          observatii_ladite?: string | null
          pret_lei_kg: number
          produs_id?: string | null
          status_plata?: string | null
          suma_incasata_partial_lei?: number | null
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cantitate_kg?: number
          client_id?: string | null
          client_sync_id?: string
          comanda_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string
          created_by?: string | null
          data?: string
          data_incasare?: string | null
          data_incasare_partiala?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_vanzare?: string
          observatii_ladite?: string | null
          pret_lei_kg?: number
          produs_id?: string | null
          status_plata?: string | null
          suma_incasata_partial_lei?: number | null
          sync_status?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vanzari_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_produs_id_fkey"
            columns: ["produs_id"]
            isOneToOne: false
            referencedRelation: "produse"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vanzari_butasi: {
        Row: {
          adresa_livrare: string | null
          avans_data: string | null
          avans_suma: number
          cantitate_butasi: number
          client_id: string | null
          client_nume_manual: string | null
          created_at: string | null
          data: string
          data_comanda: string
          data_livrare_estimata: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_vanzare_butasi: string
          observatii: string | null
          parcela_sursa_id: string | null
          pret_unitar_lei: number
          soi_butasi: string | null
          status: string
          sursa_comanda: string | null
          tenant_id: string | null
          tip_fruct: string | null
          total_lei: number
          updated_at: string | null
        }
        Insert: {
          adresa_livrare?: string | null
          avans_data?: string | null
          avans_suma?: number
          cantitate_butasi: number
          client_id?: string | null
          client_nume_manual?: string | null
          created_at?: string | null
          data: string
          data_comanda?: string
          data_livrare_estimata?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_vanzare_butasi: string
          observatii?: string | null
          parcela_sursa_id?: string | null
          pret_unitar_lei: number
          soi_butasi?: string | null
          status?: string
          sursa_comanda?: string | null
          tenant_id?: string | null
          tip_fruct?: string | null
          total_lei?: number
          updated_at?: string | null
        }
        Update: {
          adresa_livrare?: string | null
          avans_data?: string | null
          avans_suma?: number
          cantitate_butasi?: number
          client_id?: string | null
          client_nume_manual?: string | null
          created_at?: string | null
          data?: string
          data_comanda?: string
          data_livrare_estimata?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          id_vanzare_butasi?: string
          observatii?: string | null
          parcela_sursa_id?: string | null
          pret_unitar_lei?: number
          soi_butasi?: string | null
          status?: string
          sursa_comanda?: string | null
          tenant_id?: string | null
          tip_fruct?: string | null
          total_lei?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vanzari_butasi_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_parcela_sursa_id_fkey"
            columns: ["parcela_sursa_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_parcela_sursa_id_fkey"
            columns: ["parcela_sursa_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vanzari_butasi_items: {
        Row: {
          cantitate: number
          comanda_id: string
          created_at: string
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          pret_unitar: number
          soi: string
          subtotal: number
          tenant_id: string
        }
        Insert: {
          cantitate: number
          comanda_id: string
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          pret_unitar: number
          soi: string
          subtotal: number
          tenant_id: string
        }
        Update: {
          cantitate?: number
          comanda_id?: string
          created_at?: string
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string
          pret_unitar?: number
          soi?: string
          subtotal?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vanzari_butasi_items_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "vanzari_butasi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_items_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "vanzari_butasi_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      activitati_extended: {
        Row: {
          client_sync_id: string | null
          conflict_flag: boolean | null
          created_at: string | null
          created_by: string | null
          cultura_id: string | null
          data_aplicare: string | null
          data_origin: string | null
          data_recoltare_permisa: string | null
          demo_seed_id: string | null
          doza: string | null
          id: string | null
          id_activitate: string | null
          observatii: string | null
          operator: string | null
          parcela_id: string | null
          produs_utilizat: string | null
          status_pauza: string | null
          sync_status: string | null
          tenant_id: string | null
          timp_pauza_zile: number | null
          tip_activitate: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          client_sync_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string | null
          created_by?: string | null
          cultura_id?: string | null
          data_aplicare?: string | null
          data_origin?: string | null
          data_recoltare_permisa?: never
          demo_seed_id?: string | null
          doza?: string | null
          id?: string | null
          id_activitate?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id?: string | null
          produs_utilizat?: string | null
          status_pauza?: never
          sync_status?: string | null
          tenant_id?: string | null
          timp_pauza_zile?: number | null
          tip_activitate?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          client_sync_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string | null
          created_by?: string | null
          cultura_id?: string | null
          data_aplicare?: string | null
          data_origin?: string | null
          data_recoltare_permisa?: never
          demo_seed_id?: string | null
          doza?: string | null
          id?: string | null
          id_activitate?: string | null
          observatii?: string | null
          operator?: string | null
          parcela_id?: string | null
          produs_utilizat?: string | null
          status_pauza?: never
          sync_status?: string | null
          tenant_id?: string | null
          timp_pauza_zile?: number | null
          tip_activitate?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activitati_agricole_cultura_id_fkey"
            columns: ["cultura_id"]
            isOneToOne: false
            referencedRelation: "culturi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_agricole_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      activitati_extra_extended: {
        Row: {
          cost_lei: number | null
          cost_lei_per_m2: number | null
          cost_lei_per_ora: number | null
          created_at: string | null
          data: string | null
          descriere: string | null
          id: string | null
          id_activitate: string | null
          manopera_ore: number | null
          manopera_persoane: number | null
          nume_parcela: string | null
          observatii: string | null
          parcela_id: string | null
          soi_plantat: string | null
          suprafata_m2: number | null
          tenant_id: string | null
          tip_activitate: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activitati_extra_season_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_extra_season_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activitati_extra_season_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_leaderboard: {
        Row: {
          anon_id: string | null
          campaign_id: string | null
          city: string | null
          rank: number | null
          total_qty: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_orders_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "shop_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      parcele_extended: {
        Row: {
          an_plantare: number | null
          created_at: string | null
          created_by: string | null
          cultura: string | null
          data_origin: string | null
          data_plantarii: string | null
          demo_seed_id: string | null
          densitate_plante_m2: number | null
          distanta_intre_randuri: number | null
          gps_lat: number | null
          gps_lng: number | null
          id: string | null
          id_parcela: string | null
          nr_plante: number | null
          nr_randuri: number | null
          nume_parcela: string | null
          observatii: string | null
          sistem_irigare: string | null
          soi: string | null
          soi_plantat: string | null
          stadiu: string | null
          status: string | null
          suprafata_m2: number | null
          tenant_id: string | null
          tip_fruct: string | null
          tip_unitate: string | null
          updated_at: string | null
          updated_by: string | null
          varsta_ani: number | null
        }
        Insert: {
          an_plantare?: number | null
          created_at?: string | null
          created_by?: string | null
          cultura?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          densitate_plante_m2?: never
          distanta_intre_randuri?: number | null
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string | null
          id_parcela?: string | null
          nr_plante?: number | null
          nr_randuri?: number | null
          nume_parcela?: string | null
          observatii?: string | null
          sistem_irigare?: string | null
          soi?: string | null
          soi_plantat?: string | null
          stadiu?: string | null
          status?: string | null
          suprafata_m2?: number | null
          tenant_id?: string | null
          tip_fruct?: string | null
          tip_unitate?: string | null
          updated_at?: string | null
          updated_by?: string | null
          varsta_ani?: never
        }
        Update: {
          an_plantare?: number | null
          created_at?: string | null
          created_by?: string | null
          cultura?: string | null
          data_origin?: string | null
          data_plantarii?: string | null
          demo_seed_id?: string | null
          densitate_plante_m2?: never
          distanta_intre_randuri?: number | null
          gps_lat?: number | null
          gps_lng?: number | null
          id?: string | null
          id_parcela?: string | null
          nr_plante?: number | null
          nr_randuri?: number | null
          nume_parcela?: string | null
          observatii?: string | null
          sistem_irigare?: string | null
          soi?: string | null
          soi_plantat?: string | null
          stadiu?: string | null
          status?: string | null
          suprafata_m2?: number | null
          tenant_id?: string | null
          tip_fruct?: string | null
          tip_unitate?: string | null
          updated_at?: string | null
          updated_by?: string | null
          varsta_ani?: never
        }
        Relationships: [
          {
            foreignKeyName: "parcele_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vanzari_butasi_extended: {
        Row: {
          adresa_livrare: string | null
          avans_data: string | null
          avans_suma: number | null
          cantitate_butasi: number | null
          client_id: string | null
          created_at: string | null
          data: string | null
          data_comanda: string | null
          data_livrare_estimata: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string | null
          id_vanzare_butasi: string | null
          observatii: string | null
          parcela_sursa_id: string | null
          pret_unitar_lei: number | null
          soi_butasi: string | null
          status: string | null
          tenant_id: string | null
          tip_fruct: string | null
          total_lei: number | null
          updated_at: string | null
        }
        Insert: {
          adresa_livrare?: string | null
          avans_data?: string | null
          avans_suma?: number | null
          cantitate_butasi?: number | null
          client_id?: string | null
          created_at?: string | null
          data?: string | null
          data_comanda?: string | null
          data_livrare_estimata?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string | null
          id_vanzare_butasi?: string | null
          observatii?: string | null
          parcela_sursa_id?: string | null
          pret_unitar_lei?: number | null
          soi_butasi?: string | null
          status?: string | null
          tenant_id?: string | null
          tip_fruct?: string | null
          total_lei?: number | null
          updated_at?: string | null
        }
        Update: {
          adresa_livrare?: string | null
          avans_data?: string | null
          avans_suma?: number | null
          cantitate_butasi?: number | null
          client_id?: string | null
          created_at?: string | null
          data?: string | null
          data_comanda?: string | null
          data_livrare_estimata?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string | null
          id_vanzare_butasi?: string | null
          observatii?: string | null
          parcela_sursa_id?: string | null
          pret_unitar_lei?: number | null
          soi_butasi?: string | null
          status?: string | null
          tenant_id?: string | null
          tip_fruct?: string | null
          total_lei?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vanzari_butasi_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_parcela_sursa_id_fkey"
            columns: ["parcela_sursa_id"]
            isOneToOne: false
            referencedRelation: "parcele"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_parcela_sursa_id_fkey"
            columns: ["parcela_sursa_id"]
            isOneToOne: false
            referencedRelation: "parcele_extended"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_butasi_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vanzari_extended: {
        Row: {
          cantitate_kg: number | null
          client_id: string | null
          client_sync_id: string | null
          comanda_id: string | null
          conflict_flag: boolean | null
          created_at: string | null
          created_by: string | null
          data: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string | null
          id_vanzare: string | null
          observatii_ladite: string | null
          pret_lei_kg: number | null
          status_plata: string | null
          sync_status: string | null
          tenant_id: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          cantitate_kg?: number | null
          client_id?: string | null
          client_sync_id?: string | null
          comanda_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string | null
          id_vanzare?: string | null
          observatii_ladite?: string | null
          pret_lei_kg?: number | null
          status_plata?: string | null
          sync_status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          cantitate_kg?: number | null
          client_id?: string | null
          client_sync_id?: string | null
          comanda_id?: string | null
          conflict_flag?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data?: string | null
          data_origin?: string | null
          demo_seed_id?: string | null
          id?: string | null
          id_vanzare?: string | null
          observatii_ladite?: string | null
          pret_lei_kg?: number | null
          status_plata?: string | null
          sync_status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vanzari_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comenzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vanzari_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      aplicari_pentru_module: {
        Args: never
        Returns: {
          created_at: string
          data_aplicata: string | null
          data_planificata: string | null
          id: string
          lot_id: string | null
          metoda_aplicare: string | null
          parcela_id: string
          produse: Json
          status: string
          tip_interventie: string | null
        }[]
      }
      curata_masurarea: {
        Args: never
        Returns: Json
      }
      intreaba_feedback: {
        Args: never
        Returns: boolean
      }
      lansare_conturi: {
        Args: { p_cu_test?: boolean; p_de: string; p_pana: string }
        Returns: {
          user_id: string
          creat: string
          ferma: string
          localitate: string | null
          email: string
          telefon: string | null
          sursa: string
          campanie: string
          continut: string
          recoltari: number
          comenzi: number
          cheltuieli: number
          tratamente: number
          parcele: number
          ultima_intrare: string | null
        }[]
      }
      lansare_erori: {
        Args: { p_de: string; p_pana: string }
        Returns: {
          amprenta: string
          mesaj: string
          stack: string | null
          pagini: string[]
          ori: number
          utilizatori: number
          build: string | null
          browsere: string[]
          prima: string
          ultima: string
        }[]
      }
      lansare_feedback: {
        Args: { p_cu_test?: boolean }
        Returns: {
          user_id: string
          creat: string
          ferma: string
          stare: string
          mesaj: string | null
          pot_suna: boolean | null
          telefon: string | null
          email: string
        }[]
      }
      lansare_formulare: {
        Args: { p_cu_test?: boolean; p_de: string; p_demo?: boolean; p_pana: string }
        Returns: {
          formular: string
          ecran: string
          deschise: number
          salvate: number
          nesalvate: number
          opriri: Json
        }[]
      }
      lansare_palnie: {
        Args: { p_cu_test?: boolean; p_de: string; p_pana: string }
        Returns: {
          sursa: string
          campanie: string
          continut: string
          vizitatori: number
          demo_deschis: number
          demo_pornit: number
          inregistrare_inceputa: number
          conturi: number
          ferma_numita: number
          prima_inregistrare: number
          revenit_2_7: number
          pot_2_7: number
          revenit_dupa_7: number
          pot_dupa_7: number
        }[]
      }
      mesaj_whatsapp_pentru_clienti: {
        Args: never
        Returns: string
      }
      noteaza_eroare_client: {
        Args: { p_eroare: Json; p_tenant?: string; p_user?: string }
        Returns: boolean
      }
      noteaza_eveniment_vizitator: {
        Args: { p_date?: Json; p_eveniment: string; p_vizitator: string }
        Returns: boolean
      }
      noteaza_sursa_inscriere: {
        Args: { p_sursa?: Json }
        Returns: boolean
      }
      produse_pentru_comenzi: {
        Args: never
        Returns: {
          created_at: string
          id: string
          nume: string
          status: string
        }[]
      }
      recoltari_pentru_module: {
        Args: never
        Returns: {
          created_at: string | null
          data: string
          kg_cal1: number | null
          kg_cal2: number | null
          nr_culegatori: number | null
          parcela_id: string | null
        }[]
      }
      setari_pentru_module: {
        Args: never
        Returns: {
          analize_public_implicit: Json
          are_loc: boolean
          prag_capcane: Json
          pret_prag_maxim_lei_kg: number | null
          pret_prag_minim_lei_kg: number | null
          pret_standard_activ_lei_kg: number | null
          pret_standard_perioada: string | null
        }[]
      }
      clienti_pentru_comenzi: {
        Args: never
        Returns: {
          adresa: string | null
          id: string
          id_client: string
          latitudine: number | null
          longitudine: number | null
          nume_client: string
          pret_negociat_lei_kg: number | null
          telefon: string | null
          tip: string | null
        }[]
      }
      culegatori_pentru_module: {
        Args: never
        Returns: {
          id: string
          nume_prenume: string
          status_activ: boolean
          tarif_lei_kg: number | null
        }[]
      }
      parcela_e_a_fermei: {
        Args: { p_parcela_id: string }
        Returns: boolean
      }
      parcele_pentru_module: {
        Args: never
        Returns: {
          an_plantare: number | null
          apare_in_dashboard: boolean | null
          contribuie_la_productie: boolean | null
          created_at: string
          cultura: string | null
          id: string
          id_parcela: string
          mod_lastari: string | null
          nr_plante: number | null
          nume_parcela: string
          rol: string | null
          soi: string | null
          soi_plantat: string | null
          stadiu: string | null
          status: string | null
          status_operational: string | null
          suprafata_m2: number | null
          tip_fruct: string | null
          tip_unitate: string | null
          volum_solutie_l: number | null
        }[]
      }
      tratamente_vechi: {
        Args: never
        Returns: {
          created_at: string
          data_aplicare: string
          doza: string | null
          id: string
          id_activitate: string | null
          observatii: string | null
          operator: string | null
          parcela_id: string | null
          produs_utilizat: string | null
          status: string | null
          timp_pauza_zile: number | null
          tip_activitate: string | null
        }[]
      }
      admin_count_audit_logs: { Args: never; Returns: number }
      admin_list_audit_logs: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          action: string
          actor_email: string
          created_at: string
          id: string
          new_plan: string
          old_plan: string
          tenant_name: string
        }[]
      }
      admin_list_tenants: {
        Args: never
        Returns: {
          created_at: string
          is_association_approved: boolean
          owner_email: string
          parcels_count: number
          plan: string
          tenant_id: string
          tenant_name: string
          users_count: number
        }[]
      }
      admin_set_tenant_plan: {
        Args: { p_plan: string; p_tenant_id: string }
        Returns: {
          id: string
          plan: string
          updated_at: string
        }[]
      }
      bucharest_today: { Args: never; Returns: string }
      check_and_increment_ai_usage:
        | { Args: { p_today: string; p_user_id: string }; Returns: Json }
        | {
            Args: { p_limit: number; p_today: string; p_user_id: string }
            Returns: Json
          }
      check_and_log_ai_usage:
        | {
            Args: { p_feature: string; p_tenant_id: string; p_user_id: string }
            Returns: Json
          }
        | {
            Args: {
              p_feature: string
              p_tenant_id: string
              p_tenant_limit: number
              p_tenant_window_minutes: number
              p_user_id: string
              p_user_limit: number
              p_user_window_minutes: number
            }
            Returns: Json
          }
      check_recent_shop_order: {
        Args: {
          p_campaign_id?: string
          p_customer_phone: string
          p_minutes?: number
          p_tenant_id: string
        }
        Returns: Json
      }
      consume_active_stock_reservations_for_comanda: {
        Args: {
          p_comanda_id: string
          p_delivered_qty: number
          p_delivery_date: string
          p_delivery_note?: string
          p_tenant_id: string
          p_vanzare_id: string
        }
        Returns: number
      }
      create_ajustare_stoc: {
        Args: {
          p_client_sync_id?: string
          p_data?: string
          p_delta_kg: number
          p_motiv?: string
          p_tip: string
        }
        Returns: {
          client_sync_id: string | null
          created_at: string
          created_by: string | null
          data: string
          delta_kg: number
          id: string
          motiv: string | null
          tenant_id: string
          tip: string
        }
        SetofOptions: {
          from: "*"
          to: "ajustari_stoc"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_notification: {
        Args: {
          p_body?: string
          p_data?: Json
          p_entity_id?: string
          p_entity_type?: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: string
      }
      create_recoltare_idempotent: {
        Args: {
          p_client_sync_id: string
          p_culegator_id: string
          p_data: string
          p_kg_cal1?: number
          p_kg_cal2?: number
          p_observatii?: string
          p_parcela_id: string
          p_tenant_id?: string
        }
        Returns: {
          cantitate_kg: number
          client_sync_id: string
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          culegator_id: string | null
          cultura_id: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_recoltare: string
          kg_cal1: number
          kg_cal2: number
          observatii: string | null
          parcela_id: string | null
          pret_lei_pe_kg_snapshot: number
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          valoare_munca_lei: number
        }
        SetofOptions: {
          from: "*"
          to: "recoltari"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_recoltare_with_stock:
        | {
            Args: {
              p_culegator_id: string
              p_data: string
              p_kg_cal1?: number
              p_kg_cal2?: number
              p_observatii?: string
              p_parcela_id: string
            }
            Returns: {
              cantitate_kg: number
              client_sync_id: string
              conflict_flag: boolean | null
              created_at: string
              created_by: string | null
              culegator_id: string | null
              cultura_id: string | null
              data: string
              data_origin: string | null
              demo_seed_id: string | null
              id: string
              id_recoltare: string
              kg_cal1: number
              kg_cal2: number
              observatii: string | null
              parcela_id: string | null
              pret_lei_pe_kg_snapshot: number
              sync_status: string | null
              tenant_id: string
              updated_at: string
              updated_by: string | null
              valoare_munca_lei: number
            }
            SetofOptions: {
              from: "*"
              to: "recoltari"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_culegator_id: string
              p_data: string
              p_kg_cal1?: number
              p_kg_cal2?: number
              p_observatii?: string
              p_parcela_id: string
              p_tenant_id?: string
            }
            Returns: {
              cantitate_kg: number
              client_sync_id: string
              conflict_flag: boolean | null
              created_at: string
              created_by: string | null
              culegator_id: string | null
              cultura_id: string | null
              data: string
              data_origin: string | null
              demo_seed_id: string | null
              id: string
              id_recoltare: string
              kg_cal1: number
              kg_cal2: number
              observatii: string | null
              parcela_id: string | null
              pret_lei_pe_kg_snapshot: number
              sync_status: string | null
              tenant_id: string
              updated_at: string
              updated_by: string | null
              valoare_munca_lei: number
            }
            SetofOptions: {
              from: "*"
              to: "recoltari"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      create_vanzare_with_stock: {
        Args: {
          p_calitate?: string
          p_cantitate_kg?: number
          p_client_id?: string
          p_client_sync_id?: string
          p_comanda_id?: string
          p_data: string
          p_observatii_ladite?: string
          p_pret_lei_kg?: number
          p_status_plata?: string
          p_sync_status?: string
          p_tenant_id?: string
        }
        Returns: {
          cantitate_kg: number
          client_id: string | null
          client_sync_id: string
          comanda_id: string | null
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          data: string
          data_incasare: string | null
          data_incasare_partiala: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_vanzare: string
          observatii_ladite: string | null
          pret_lei_kg: number
          produs_id: string | null
          status_plata: string | null
          suma_incasata_partial_lei: number | null
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vanzari"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_tenant_id: { Args: never; Returns: string }
      delete_comanda_atomic: {
        Args: { p_comanda_id: string; p_tenant_id?: string }
        Returns: undefined
      }
      delete_demo_for_tenant: { Args: { p_tenant_id: string }; Returns: Json }
      delete_recoltare_with_stock: {
        Args: { p_recoltare_id: string }
        Returns: undefined
      }
      delete_vanzare_with_stock: {
        Args: { p_vanzare_id: string }
        Returns: undefined
      }
      deliver_and_clone_comanda: {
        Args: {
          p_comanda_id: string
          p_new_cantitate_kg: number
          p_new_data_livrare: string
        }
        Returns: Json
      }
      deliver_order_atomic: {
        Args: {
          p_delivered_qty: number
          p_order_id: string
          p_payment_status?: string
          p_remaining_delivery_date?: string
        }
        Returns: Json
      }
      deliver_shop_order_atomic: {
        Args: { p_payment_status?: string; p_shop_order_id: string }
        Returns: Json
      }
      deliver_shop_order_atomic_partial: {
        Args: {
          p_delivered_kg: number
          p_payment_status?: string
          p_remaining_delivery_date?: string
          p_shop_order_id: string
        }
        Returns: Json
      }
      generate_business_id: { Args: { prefix: string }; Returns: string }
      generate_farmer_weekly_summary: {
        Args: { p_anchor_date?: string }
        Returns: {
          item_count: number
          notification_id: string
          tenant_id: string
          week_end: string
          week_start: string
        }[]
      }
      get_association_role: { Args: { p_user_id: string }; Returns: string }
      get_public_farmer_card: {
        Args: { p_tenant_id: string }
        Returns: {
          farm_name: string
          legal_badge: string
          locality: string
          tenant_id: string
        }[]
      }
      get_sellable_cal1_stock_summary: {
        Args: { p_tenant_id?: string }
        Returns: {
          consumat_definitiv_cal1_kg: number
          disponibil_cal1_kg: number
          legacy_in_livrare_fara_rezervare_kg: number
          recoltat_cal1_kg: number
          rezervat_activ_cal1_kg: number
          stoc_cal1_ledger_kg: number
        }[]
      }
      is_legal_docs_complete: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      is_superadmin: { Args: { check_user_id?: string }; Returns: boolean }
      is_tenant_owner: { Args: { p_tenant: string }; Returns: boolean }
      list_association_farmer_legal_status: {
        Args: never
        Returns: {
          farm_name: string
          full_name: string
          legal_docs_complete: boolean
          legal_type: Database["public"]["Enums"]["farmer_legal_type"]
          locality: string
          logo_url: string
          owner_user_id: string
          tenant_id: string
        }[]
      }
      list_sellable_cal1_buckets_for_reservation: {
        Args: { p_tenant_id?: string }
        Returns: {
          available_kg: number
          calitate: string
          depozit: string
          locatie_id: string
          produs: string
        }[]
      }
      list_shop_orders_in_delivery_today: {
        Args: never
        Returns: {
          campaign_id: string | null
          checkout_response: Json | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string | null
          delivery_city: string | null
          delivery_date: string | null
          delivery_mode: string
          delivery_position: number | null
          delivery_zone: string | null
          id: string
          idempotency_key: string | null
          in_suceava: boolean | null
          items: Json
          needs_confirmation: boolean | null
          notes: string | null
          notified_wa: boolean
          order_kind: string
          status: string
          tenant_id: string | null
          total_lei: number
        }[]
        SetofOptions: {
          from: "*"
          to: "shop_orders"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mark_association_order_delivered_atomic: {
        Args: { p_line_ids: string[]; p_order_id: string }
        Returns: Json
      }
      mark_comanda_incasata: {
        Args: { p_comanda_id: string }
        Returns: {
          cantitate_kg: number
          client_id: string | null
          client_sync_id: string
          comanda_id: string | null
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          data: string
          data_incasare: string | null
          data_incasare_partiala: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_vanzare: string
          observatii_ladite: string | null
          pret_lei_kg: number
          produs_id: string | null
          status_plata: string | null
          suma_incasata_partial_lei: number | null
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vanzari"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      merge_clienti_duplicates: {
        Args: {
          p_merged_by?: string
          p_orphan_ids: string[]
          p_principal_id: string
          p_tenant_id: string
        }
        Returns: {
          comenzi_migrated: number
          orphan_id: string
          vanzari_butasi_migrated: number
          vanzari_migrated: number
        }[]
      }
      normalize_phone_number_for_match: {
        Args: { p_value: string }
        Returns: string
      }
      operator_can_write: { Args: { p_module: string }; Returns: boolean }
      operator_is_operator: { Args: never; Returns: boolean }
      place_preorder_atomic: {
        Args: {
          p_campaign_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address: string
          p_delivery_city: string
          p_delivery_mode: string
          p_idempotency_key?: string
          p_in_suceava?: boolean
          p_items: Json
          p_notes?: string
          p_preferred_delivery_date?: string
          p_tenant_id: string
          p_total_lei: number
        }
        Returns: Json
      }
      promote_shop_order_to_comanda: {
        Args: { p_shop_order_id: string }
        Returns: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        SetofOptions: {
          from: "*"
          to: "comenzi"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reconcile_unbridged_shop_orders: {
        Args: { p_limit?: number; p_tenant_id?: string }
        Returns: Json
      }
      refresh_tenant_metrics_daily: {
        Args: { p_date?: string }
        Returns: {
          created_at: string
          date: string
          id: string
          total_kg_cal1: number
          total_kg_cal2: number
          total_parcele: number
          total_recoltari: number
          total_revenue: number
          total_revenue_lei: number
          total_tenants: number
          total_vanzari: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tenant_metrics_daily"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      release_comanda_delivery_reservation: {
        Args: {
          p_comanda_id: string
          p_next_status: Database["public"]["Enums"]["comanda_status"]
        }
        Returns: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        SetofOptions: {
          from: "*"
          to: "comenzi"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      release_shop_order_delivery_reservation: {
        Args: { p_next_status: string; p_shop_order_id: string }
        Returns: {
          campaign_id: string | null
          checkout_response: Json | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string | null
          delivery_city: string | null
          delivery_date: string | null
          delivery_mode: string
          delivery_position: number | null
          delivery_zone: string | null
          id: string
          idempotency_key: string | null
          in_suceava: boolean | null
          items: Json
          needs_confirmation: boolean | null
          notes: string | null
          notified_wa: boolean
          order_kind: string
          status: string
          tenant_id: string | null
          total_lei: number
        }
        SetofOptions: {
          from: "*"
          to: "shop_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reopen_comanda_atomic: {
        Args: { p_comanda_id: string; p_tenant_id?: string }
        Returns: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        SetofOptions: {
          from: "*"
          to: "comenzi"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reorder_shop_deliveries_today: {
        Args: { p_order_ids: string[] }
        Returns: number
      }
      reserve_sellable_cal1_stock: {
        Args: {
          p_comanda_id?: string
          p_metadata?: Json
          p_required_kg?: number
          p_shop_order_id?: string
          p_source_type: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      resolve_recoltare_stock_identity: {
        Args: {
          p_observatii?: string
          p_parcela_id: string
          p_tenant_id?: string
        }
        Returns: Json
      }
      resolve_shop_order_total_kg_loose: {
        Args: { p_items: Json }
        Returns: number
      }
      resolve_zmeura_produs_id: {
        Args: { p_tenant_id: string }
        Returns: string
      }
      resync_shop_order_bridge_qty: {
        Args: { p_shop_order_id: string }
        Returns: Json
      }
      seed_demo_for_tenant:
        | { Args: { p_tenant_id: string }; Returns: Json }
        | { Args: { p_demo_type?: string; p_tenant_id: string }; Returns: Json }
      set_comanda_delivered: {
        Args: {
          p_comanda_id: string
          p_delivered_qty?: number
          p_status_plata?: string
        }
        Returns: Json
      }
      set_comanda_in_delivery: {
        Args: { p_comanda_id: string }
        Returns: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        SetofOptions: {
          from: "*"
          to: "comenzi"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_comanda_in_delivery_with_reservation: {
        Args: { p_comanda_id: string }
        Returns: {
          canal_confirmare: string | null
          cantitate_kg: number
          client_id: string | null
          client_nume_manual: string | null
          cost_livrare: number
          created_at: string
          created_by: string | null
          customer_snapshot: Json | null
          data_comanda: string
          data_livrare: string
          data_origin: string | null
          demo_seed_id: string | null
          dup_phone_warning: string | null
          id: string
          last_call_status: string | null
          linked_vanzare_id: string | null
          locatie_livrare: string | null
          note_interne: string | null
          numar_comanda_scurt: string | null
          observatii: string | null
          order_kind: string
          ordine_livrare: number | null
          parent_comanda_id: string | null
          pret_per_kg: number
          prioritara: boolean
          produs_id: string | null
          status: string
          stock_deducted: boolean
          telefon: string | null
          tenant_id: string
          total: number
          updated_at: string
          updated_by: string | null
          whatsapp_consent: boolean
        }
        SetofOptions: {
          from: "*"
          to: "comenzi"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_shop_customer_acquisition_source_once: {
        Args: { p_phone: string; p_source: string; p_tenant_id: string }
        Returns: boolean
      }
      set_shop_order_delivered: {
        Args: {
          p_delivered_qty?: number
          p_shop_order_id: string
          p_status_plata?: string
        }
        Returns: Json
      }
      set_shop_order_in_delivery: {
        Args: { p_delivery_date?: string; p_shop_order_id: string }
        Returns: Json
      }
      set_shop_order_in_delivery_with_reservation: {
        Args: { p_delivery_date?: string; p_shop_order_id: string }
        Returns: {
          campaign_id: string | null
          checkout_response: Json | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string | null
          delivery_city: string | null
          delivery_date: string | null
          delivery_mode: string
          delivery_position: number | null
          delivery_zone: string | null
          id: string
          idempotency_key: string | null
          in_suceava: boolean | null
          items: Json
          needs_confirmation: boolean | null
          notes: string | null
          notified_wa: boolean
          order_kind: string
          status: string
          tenant_id: string | null
          total_lei: number
        }
        SetofOptions: {
          from: "*"
          to: "shop_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sync_recoltare_stock_movements: {
        Args: {
          p_data: string
          p_kg_cal1?: number
          p_kg_cal2?: number
          p_observatii?: string
          p_parcela_id: string
          p_recoltare_id: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      sync_shop_order_bridge_status: {
        Args: { p_next_status: string; p_shop_order_id: string }
        Returns: Json
      }
      tenant_has_core_data: { Args: { p_tenant_id: string }; Returns: boolean }
      update_my_farm_name: {
        Args: { p_farm_name: string }
        Returns: {
          farm_name: string
          tenant_id: string
        }[]
      }
      update_recoltare_with_stock: {
        Args: {
          p_culegator_id: string
          p_data: string
          p_kg_cal1?: number
          p_kg_cal2?: number
          p_observatii?: string
          p_parcela_id: string
          p_recoltare_id: string
        }
        Returns: {
          cantitate_kg: number
          client_sync_id: string
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          culegator_id: string | null
          cultura_id: string | null
          data: string
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_recoltare: string
          kg_cal1: number
          kg_cal2: number
          observatii: string | null
          parcela_id: string | null
          pret_lei_pe_kg_snapshot: number
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          valoare_munca_lei: number
        }
        SetofOptions: {
          from: "*"
          to: "recoltari"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_vanzare_with_stock: {
        Args: {
          p_cantitate_kg?: number
          p_client_id?: string
          p_data?: string
          p_observatii_ladite?: string
          p_pret_lei_kg?: number
          p_status_plata?: string
          p_tenant_id?: string
          p_vanzare_id: string
        }
        Returns: {
          cantitate_kg: number
          client_id: string | null
          client_sync_id: string
          comanda_id: string | null
          conflict_flag: boolean | null
          created_at: string
          created_by: string | null
          data: string
          data_incasare: string | null
          data_incasare_partiala: string | null
          data_origin: string | null
          demo_seed_id: string | null
          id: string
          id_vanzare: string
          observatii_ladite: string | null
          pret_lei_kg: number
          produs_id: string | null
          status_plata: string | null
          suma_incasata_partial_lei: number | null
          sync_status: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vanzari"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_plan_tratament_cu_linii: {
        Args: {
          p_an: number
          p_linii: Json
          p_parcele_ids: string[]
          p_plan_data: Json
          p_plan_id: string
        }
        Returns: Json
      }
      upsert_shop_customer: {
        Args: {
          p_default_delivery_address?: string
          p_default_delivery_city?: string
          p_default_delivery_mode?: string
          p_name: string
          p_order_value_lei?: number
          p_phone: string
          p_tenant_id: string
        }
        Returns: string
      }
      upsert_with_idempotency: {
        Args: { payload: Json; table_name: string }
        Returns: Json
      }
      user_can_manage_tenant: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      validate_suprafata_culturi: {
        Args: { p_cultura_id?: string; p_solar_id: string; p_suprafata: number }
        Returns: boolean
      }
    }
    Enums: {
      comanda_status:
        | "noua"
        | "confirmata"
        | "programata"
        | "in_livrare"
        | "livrata"
        | "anulata"
      farmer_legal_type: "certificat_producator" | "pfa" | "ii" | "srl"
      miscare_stoc_tip_global:
        | "recoltare"
        | "ajustare"
        | "vanzare"
        | "transformare"
        | "corectie"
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
      comanda_status: [
        "noua",
        "confirmata",
        "programata",
        "in_livrare",
        "livrata",
        "anulata",
      ],
      farmer_legal_type: ["certificat_producator", "pfa", "ii", "srl"],
      miscare_stoc_tip_global: [
        "recoltare",
        "ajustare",
        "vanzare",
        "transformare",
        "corectie",
      ],
    },
  },
} as const
