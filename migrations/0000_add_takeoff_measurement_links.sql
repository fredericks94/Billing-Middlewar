CREATE TABLE "activity_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"actor_id" text,
	"actor_name" text,
	"actor_type" text,
	"job_id" text,
	"job_name" text,
	"employee_id" integer,
	"invoice_id" integer,
	"timesheet_id" integer,
	"metadata" jsonb,
	"icon_type" text,
	"color_hint" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_import_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"import_id" integer NOT NULL,
	"row_number" integer NOT NULL,
	"raw_data" jsonb,
	"mapped_data" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"validation_errors" jsonb,
	"matched_record_id" text,
	"match_confidence" real,
	"match_reason" text,
	"created_record_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_imports" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" text NOT NULL,
	"file_name" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"column_mappings" jsonb,
	"preview_data" jsonb,
	"total_rows" integer,
	"success_count" integer DEFAULT 0,
	"error_count" integer DEFAULT 0,
	"skip_count" integer DEFAULT 0,
	"errors" jsonb,
	"created_record_ids" jsonb,
	"imported_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "allowance_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"default_rate" real DEFAULT 0,
	"default_rate_type" text DEFAULT 'hourly' NOT NULL,
	"is_taxable" boolean DEFAULT true,
	"include_in_super" boolean DEFAULT false,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "allowance_types_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "approval_actions" (
	"id" serial PRIMARY KEY NOT NULL,
	"email_id" integer NOT NULL,
	"user_id" varchar,
	"action" text NOT NULL,
	"notes" text,
	"amount" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_rules" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"min_amount" real NOT NULL,
	"max_amount" real,
	"required_role_id" integer,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approvals" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"approved_by_user_id" text,
	"approved_by_portal_user_id" integer,
	"signed_at" timestamp,
	"signature_blob" text,
	"comment" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "budget_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"budget_id" integer NOT NULL,
	"cost_code_id" integer,
	"cost_group_id" integer,
	"description" text NOT NULL,
	"scope_item_id" integer,
	"takeoff_measurement_id" integer,
	"quantity" real DEFAULT 1,
	"unit" text,
	"unit_cost" real DEFAULT 0,
	"quantity_source" text DEFAULT 'manual',
	"quantity_formula" text,
	"unit_cost_formula" text,
	"unit_price_formula" text,
	"margin_percent" real,
	"unit_price" real DEFAULT 0,
	"labor_rate_id" integer,
	"planned_cost" real DEFAULT 0 NOT NULL,
	"planned_revenue" real DEFAULT 0,
	"actual_cost" real DEFAULT 0,
	"category" text,
	"sort_order" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "budgets" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"locked_at" timestamp,
	"locked_by" text,
	"total_planned_cost" real DEFAULT 0,
	"total_planned_revenue" real DEFAULT 0,
	"bills_actual_cost" real DEFAULT 0,
	"labor_actual_cost" real DEFAULT 0,
	"margin_percent" real DEFAULT 30,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "builders" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"contact_name" text,
	"email" text,
	"phone" text,
	"address" text,
	"abn" text,
	"notes" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_costing_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"superannuation_pct" real DEFAULT 11.5,
	"workers_comp_pct" real DEFAULT 3,
	"payroll_tax_pct" real DEFAULT 0,
	"leave_loading_pct" real DEFAULT 4,
	"sick_leave_pct" real DEFAULT 4,
	"public_holidays_pct" real DEFAULT 4,
	"other_on_costs_pct" real DEFAULT 0,
	"part_time_accrues_leave" boolean DEFAULT true,
	"weeks_per_year" integer DEFAULT 48,
	"hours_per_week" integer DEFAULT 38,
	"utilization_pct" real DEFAULT 75,
	"num_field_workers" integer DEFAULT 1,
	"target_profit_margin_pct" real DEFAULT 20,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"scope_focus" text[],
	"default_job_type" text,
	"ai_confidence_threshold" integer DEFAULT 80,
	"ai_auto_process" boolean DEFAULT true,
	"scope_detail_level" text DEFAULT 'detailed',
	"enable_room_breakdown" boolean DEFAULT true,
	"include_cost_estimates" boolean DEFAULT true,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "catalog_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"cost_item_id" text,
	"name" text NOT NULL,
	"description" text,
	"quantity_formula" text,
	"unit" text,
	"unit_cost" real DEFAULT 0,
	"unit_price" real DEFAULT 0,
	"cost_code" text,
	"cost_type" text,
	"category" text,
	"is_taxable" boolean DEFAULT true,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"change_order_id" integer NOT NULL,
	"cost_code_id" integer,
	"description" text NOT NULL,
	"qty" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real DEFAULT 0 NOT NULL,
	"cost_delta" real DEFAULT 0 NOT NULL,
	"revenue_delta" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"number" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"sent_at" timestamp,
	"approved_at" timestamp,
	"approved_by" text,
	"cost_delta" real DEFAULT 0,
	"revenue_delta" real DEFAULT 0,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"abn" text,
	"phone" text,
	"email" text,
	"address" text,
	"city" text,
	"state" text,
	"postcode" text,
	"country" text DEFAULT 'Australia',
	"logo_url" text,
	"billing_plan" text DEFAULT 'trial',
	"trial_ends_at" timestamp,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "company_branding" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_name" text NOT NULL,
	"trading_name" text,
	"logo_url" text,
	"primary_color" text DEFAULT '#0ea5e9',
	"secondary_color" text DEFAULT '#1e293b',
	"accent_color" text DEFAULT '#10b981',
	"address" text,
	"city" text,
	"state" text,
	"postcode" text,
	"country" text DEFAULT 'Australia',
	"phone" text,
	"email" text,
	"website" text,
	"abn" text,
	"acn" text,
	"bank_name" text,
	"bank_bsb" text,
	"bank_account" text,
	"payment_terms" text DEFAULT 'Payment due within 14 days',
	"invoice_notes" text,
	"quote_notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"company" text,
	"email" text,
	"phone" text,
	"billing_address" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"estimate_id" integer NOT NULL,
	"terms_text" text,
	"signed_name" text,
	"signed_at" timestamp,
	"deposit_required_amount" real,
	"contract_snapshot" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cost_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cost_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"budget_id" integer,
	"path" text NOT NULL,
	"name" text NOT NULL,
	"parent_id" integer,
	"quantity" real,
	"quantity_formula" text,
	"unit" text,
	"template_id" text,
	"template_name" text,
	"default_unit" text,
	"show_child_costs" boolean DEFAULT true,
	"show_child_deltas" boolean DEFAULT false,
	"show_children" boolean DEFAULT true,
	"show_description" boolean DEFAULT true,
	"show_quantity" boolean DEFAULT true,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_log_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"daily_log_id" integer NOT NULL,
	"photo_path" text NOT NULL,
	"photo_type" text DEFAULT 'progress' NOT NULL,
	"caption" text,
	"taken_at" timestamp,
	"taken_by" integer,
	"lat" real,
	"lng" real,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"job_address" text,
	"date" timestamp NOT NULL,
	"supervisor_id" integer NOT NULL,
	"created_by_id" integer NOT NULL,
	"time_entry_id" integer,
	"work_performed" text NOT NULL,
	"schedule_status" text,
	"disruptions" text,
	"had_disruptions" boolean DEFAULT false,
	"out_of_scope_tasks" text,
	"materials_needed" text,
	"defects_and_errors" text,
	"safety_hazards" text,
	"had_safety_hazards" boolean DEFAULT false,
	"swms_followed" boolean DEFAULT true,
	"near_misses" text,
	"had_near_misses" boolean DEFAULT false,
	"site_cleanliness" text,
	"work_remaining" text,
	"is_task_complete" boolean DEFAULT false,
	"completion_notes" text,
	"internal_notes" text,
	"materials_used" text,
	"issues_encountered" text,
	"next_day_plan" text,
	"safety_incidents" boolean DEFAULT false,
	"safety_notes" text,
	"weather_conditions" text,
	"total_workers_on_site" integer DEFAULT 1,
	"hours_worked" real,
	"status" text DEFAULT 'draft' NOT NULL,
	"photos_required" integer DEFAULT 1,
	"photos_uploaded" integer DEFAULT 0,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"review_notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"widget_order" jsonb,
	"hidden_widgets" jsonb,
	"layout_mode" text DEFAULT 'grid',
	"widget_sizes" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "defect_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"defect_id" integer NOT NULL,
	"photo_path" text NOT NULL,
	"photo_type" text DEFAULT 'before' NOT NULL,
	"caption" text,
	"taken_at" timestamp,
	"taken_by" text,
	"lat" real,
	"lng" real,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"document_type" text NOT NULL,
	"is_default" boolean DEFAULT false,
	"is_active" boolean DEFAULT true,
	"header_html" text,
	"show_logo" boolean DEFAULT true,
	"logo_position" text DEFAULT 'left',
	"show_prepared_by" boolean DEFAULT true,
	"prepared_by_name" text,
	"prepared_by_organization" text,
	"prepared_by_phone" text,
	"prepared_by_email" text,
	"prepared_by_address" text,
	"footer_html" text,
	"show_page_numbers" boolean DEFAULT true,
	"show_line_items" boolean DEFAULT true,
	"show_amounts" boolean DEFAULT true,
	"show_quantities" boolean DEFAULT true,
	"show_unit_prices" boolean DEFAULT true,
	"show_descriptions" boolean DEFAULT true,
	"show_images" boolean DEFAULT false,
	"require_signature" boolean DEFAULT false,
	"signature_disclaimer" text,
	"due_days" integer DEFAULT 14,
	"payment_terms_text" text,
	"primary_color" text DEFAULT '#3b82f6',
	"accent_color" text DEFAULT '#f59e0b',
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "duplicate_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"duplicate_hash" text NOT NULL,
	"status" text DEFAULT 'pending',
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_allowances" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"allowance_type_id" integer NOT NULL,
	"rate" real NOT NULL,
	"rate_type" text DEFAULT 'hourly' NOT NULL,
	"effective_start" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"effective_end" timestamp,
	"cost_code" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_strikes" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"category_id" integer,
	"incident_date" timestamp NOT NULL,
	"description" text NOT NULL,
	"action_type" text DEFAULT 'warning' NOT NULL,
	"points" integer DEFAULT 1,
	"job_id" text,
	"job_name" text,
	"defect_id" integer,
	"document_path" text,
	"acknowledged" boolean DEFAULT false,
	"acknowledged_at" timestamp,
	"employee_signature_path" text,
	"issued_by" text,
	"issued_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"expiry_date" timestamp,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"amount" real NOT NULL,
	"description" text NOT NULL,
	"transaction_type" text DEFAULT 'charge' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" serial PRIMARY KEY NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text,
	"phone" text,
	"hourly_rate" real DEFAULT 0 NOT NULL,
	"role" text DEFAULT 'field_worker' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"employment_type" text DEFAULT 'full_time' NOT NULL,
	"leave_loading_rate" real DEFAULT 25,
	"user_id" text,
	"profile_photo_url" text,
	"bank_account_name" text,
	"bank_bsb" text,
	"bank_account_number" text,
	"super_fund_name" text,
	"super_member_number" text,
	"tax_file_number" text,
	"emergency_contact_name" text,
	"emergency_contact_phone" text,
	"annual_leave_balance" real DEFAULT 0,
	"sick_leave_balance" real DEFAULT 0,
	"annual_leave_accrued" real DEFAULT 0,
	"sick_leave_accrued" real DEFAULT 0,
	"leave_start_date" timestamp,
	"has_fuel_card" boolean DEFAULT false,
	"balance" real DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "employees_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "estimate_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"estimate_id" integer NOT NULL,
	"cost_code_id" integer,
	"description" text NOT NULL,
	"qty" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real DEFAULT 0 NOT NULL,
	"total" real DEFAULT 0 NOT NULL,
	"is_allowance" boolean DEFAULT false,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estimates" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"subtotal" real DEFAULT 0,
	"tax" real DEFAULT 0,
	"total" real DEFAULT 0,
	"sent_at" timestamp,
	"accepted_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expense_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"xero_account_code" text NOT NULL,
	"description" text,
	"is_default" boolean DEFAULT false,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extraction_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"email_id" integer NOT NULL,
	"feedback_type" text NOT NULL,
	"description" text,
	"original_value" text,
	"corrected_value" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favorite_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"job_id" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file_folders" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"parent_folder_id" integer,
	"created_by_user_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_sync_status" (
	"id" serial PRIMARY KEY NOT NULL,
	"system" text NOT NULL,
	"last_sync_at" timestamp,
	"record_count" integer DEFAULT 0,
	"year_synced" integer,
	"status" text DEFAULT 'pending',
	"error_message" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "financial_sync_status_system_unique" UNIQUE("system")
);
--> statement-breakpoint
CREATE TABLE "fuel_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer,
	"card_number" text NOT NULL,
	"provider" text,
	"monthly_limit" real,
	"per_transaction_limit" real,
	"vehicle_rego" text,
	"vehicle_description" text,
	"status" text DEFAULT 'active' NOT NULL,
	"issued_date" timestamp,
	"expiry_date" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fuel_cards_card_number_unique" UNIQUE("card_number")
);
--> statement-breakpoint
CREATE TABLE "fuel_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"fuel_card_id" integer NOT NULL,
	"employee_id" integer,
	"transaction_date" timestamp NOT NULL,
	"amount" real NOT NULL,
	"litres" real,
	"price_per_litre" real,
	"fuel_type" text,
	"merchant_name" text,
	"merchant_location" text,
	"odometer_reading" real,
	"job_id" text,
	"job_name" text,
	"receipt_number" text,
	"receipt_path" text,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "general_files" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"storage_key" text NOT NULL,
	"mime_type" text,
	"size" integer,
	"folder_id" integer,
	"tags" text[],
	"uploaded_by_user_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"file_name" text NOT NULL,
	"file_type" text NOT NULL,
	"total_records" integer DEFAULT 0,
	"processed_records" integer DEFAULT 0,
	"imported_records" integer DEFAULT 0,
	"status" text DEFAULT 'pending' NOT NULL,
	"ai_analysis" jsonb,
	"error_message" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "import_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"group_name" text,
	"data_type" text NOT NULL,
	"raw_data" jsonb NOT NULL,
	"mapped_data" jsonb,
	"edited_data" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"ai_confidence" real DEFAULT 0,
	"ai_notes" text,
	"error_message" text,
	"decline_reason" text,
	"imported_id" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"imported_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_attachments" (
	"id" serial PRIMARY KEY NOT NULL,
	"email_id" integer NOT NULL,
	"file_name" text NOT NULL,
	"file_path" text NOT NULL,
	"file_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"uploaded_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"uploaded_by" text
);
--> statement-breakpoint
CREATE TABLE "invoice_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"invoice_id" integer NOT NULL,
	"budget_item_id" integer,
	"change_order_item_id" integer,
	"source_type" text,
	"source_id" integer,
	"description" text NOT NULL,
	"qty" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real DEFAULT 0 NOT NULL,
	"amount" real DEFAULT 0 NOT NULL,
	"approved_amount" real,
	"invoiced_percent" real,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_splits" (
	"id" serial PRIMARY KEY NOT NULL,
	"email_id" integer NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text NOT NULL,
	"amount" real NOT NULL,
	"percentage" real,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"issued_at" timestamp,
	"due_at" timestamp,
	"subtotal" real DEFAULT 0,
	"tax" real DEFAULT 0,
	"total" real DEFAULT 0 NOT NULL,
	"payment_instructions_text" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_budgets" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"labor_budget" real DEFAULT 0,
	"materials_budget" real DEFAULT 0,
	"overhead_budget" real DEFAULT 0,
	"contingency_budget" real DEFAULT 0,
	"total_budget" real DEFAULT 0,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_completion_confirmations" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"job_id" text NOT NULL,
	"time_entry_id" integer,
	"is_completed" boolean NOT NULL,
	"confirmed_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "job_defects" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"job_name" text,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"location" text,
	"severity" text DEFAULT 'minor' NOT NULL,
	"status" text DEFAULT 'reported' NOT NULL,
	"responsible_employee_id" integer,
	"assigned_to" integer,
	"fix_started_at" timestamp,
	"fix_completed_at" timestamp,
	"fix_hours" real,
	"estimated_fix_hours" real,
	"materials_cost" real DEFAULT 0,
	"labor_cost" real DEFAULT 0,
	"other_costs" real DEFAULT 0,
	"total_cost" real DEFAULT 0,
	"verified_by" text,
	"verified_at" timestamp,
	"reported_by" text,
	"reported_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"root_cause" text,
	"preventive_measures" text,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_files" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"category" text,
	"storage_key" text NOT NULL,
	"filename" text NOT NULL,
	"mime_type" text,
	"visibility" text DEFAULT 'internal' NOT NULL,
	"uploaded_by_user_id" text,
	"uploaded_by_vendor_user_id" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"user_id" varchar NOT NULL,
	"job_role" text,
	"is_primary_pm" boolean DEFAULT false,
	"added_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"thread_id" integer,
	"job_id" text,
	"channel" text DEFAULT 'internal' NOT NULL,
	"posted_by_type" text NOT NULL,
	"posted_by_id" text NOT NULL,
	"posted_by_name" text,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_order_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_order_id" integer NOT NULL,
	"description" text NOT NULL,
	"quantity" real DEFAULT 1,
	"unit" text,
	"parameter_id" integer,
	"takeoff_measurement_id" integer,
	"estimated_hours" real,
	"actual_hours" real,
	"status" text DEFAULT 'pending' NOT NULL,
	"completed_at" timestamp,
	"sort_order" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_number" text NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"assigned_to_id" integer,
	"assigned_to_name" text,
	"scheduled_date" timestamp,
	"scheduled_start_time" text,
	"scheduled_end_time" text,
	"estimated_hours" real,
	"title" text NOT NULL,
	"description" text,
	"work_instructions" text,
	"site_address" text,
	"site_contact_name" text,
	"site_contact_phone" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"priority" text DEFAULT 'normal',
	"started_at" timestamp,
	"completed_at" timestamp,
	"actual_hours" real,
	"takeoff_id" integer,
	"internal_notes" text,
	"completion_notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "job_orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "job_portal_access" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"portal_user_id" integer NOT NULL,
	"granted_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"granted_by" text
);
--> statement-breakpoint
CREATE TABLE "job_quote_line_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_quote_id" integer NOT NULL,
	"catalog_item_id" integer,
	"cost_group_path" text,
	"name" text NOT NULL,
	"description" text,
	"quantity" real DEFAULT 0,
	"quantity_formula" text,
	"is_quantity_overridden" boolean DEFAULT false,
	"unit" text,
	"unit_cost" real DEFAULT 0,
	"unit_price" real DEFAULT 0,
	"line_cost" real DEFAULT 0,
	"line_price" real DEFAULT 0,
	"cost_code" text,
	"cost_type" text,
	"is_included" boolean DEFAULT true,
	"is_taxable" boolean DEFAULT true,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_quote_parameters" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_quote_id" integer NOT NULL,
	"parameter_id" integer NOT NULL,
	"parameter_name" text NOT NULL,
	"value" text,
	"calculated_value" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_quotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"quote_number" text,
	"quote_name" text,
	"customer_name" text,
	"customer_email" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"subtotal" real DEFAULT 0,
	"gst" real DEFAULT 0,
	"total" real DEFAULT 0,
	"margin_percent" real DEFAULT 30,
	"issue_date" timestamp,
	"expiry_date" timestamp,
	"approved_at" timestamp,
	"notes" text,
	"terms" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_scope_analysis" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"rooms" jsonb,
	"line_items" jsonb,
	"takeoff_measurements" jsonb,
	"scope_text" text,
	"total_area_sqm" real,
	"total_wall_area_sqm" real,
	"total_ceiling_area_sqm" real,
	"estimated_hours" real,
	"suggested_budget_items" jsonb,
	"confidence" real,
	"notes" jsonb,
	"source_file_ids" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"analyzed_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_swms_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"template_id" integer NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"job_address" text,
	"document_path" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"first_signed_at" timestamp,
	"first_signed_by" integer,
	"last_signed_at" timestamp,
	"signature_count" integer DEFAULT 0,
	"customer_access_token" text,
	"customer_viewed_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_task_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"task_type" text NOT NULL,
	"estimated_hours" real,
	"estimated_days" real,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"template_id" integer,
	"name" text NOT NULL,
	"description" text,
	"task_type" text NOT NULL,
	"status" text DEFAULT 'not_started' NOT NULL,
	"scheduled_start_date" text,
	"scheduled_end_date" text,
	"actual_start_date" text,
	"actual_end_date" text,
	"estimated_hours" real,
	"estimated_days" real,
	"actual_hours" real,
	"percent_complete" integer DEFAULT 0,
	"sort_order" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_variation_line_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"variation_id" integer NOT NULL,
	"description" text NOT NULL,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'ea',
	"unit_cost" real DEFAULT 0 NOT NULL,
	"total_cost" real DEFAULT 0 NOT NULL,
	"category" text,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_variation_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"variation_id" integer NOT NULL,
	"photo_path" text NOT NULL,
	"caption" text,
	"uploaded_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"uploaded_by" text,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_variations" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text,
	"variation_number" text,
	"title" text NOT NULL,
	"description" text,
	"reason" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"subtotal" real DEFAULT 0,
	"markup_percent" real DEFAULT 0,
	"markup_amount" real DEFAULT 0,
	"tax_percent" real DEFAULT 10,
	"tax_amount" real DEFAULT 0,
	"total_amount" real DEFAULT 0,
	"show_to_customer" boolean DEFAULT true,
	"submitted_by" text,
	"submitted_at" timestamp,
	"approved_by" text,
	"approved_at" timestamp,
	"rejected_by" text,
	"rejected_at" timestamp,
	"rejection_reason" text,
	"internal_notes" text,
	"customer_notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_vendor_access" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"vendor_id" text NOT NULL,
	"access_level" text DEFAULT 'work_orders' NOT NULL,
	"enabled_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"disabled_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "jobtread_customer_invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"jobtread_id" text NOT NULL,
	"invoice_number" text,
	"customer_name" text NOT NULL,
	"customer_id" text,
	"job_id" text,
	"job_name" text,
	"job_number" text,
	"invoice_date" text,
	"due_date" text,
	"total" real NOT NULL,
	"status" text,
	"amount_paid" real DEFAULT 0,
	"line_items" jsonb,
	"reference" text,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "jobtread_customer_invoices_jobtread_id_unique" UNIQUE("jobtread_id")
);
--> statement-breakpoint
CREATE TABLE "jobtread_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"jobtread_id" text NOT NULL,
	"name" text NOT NULL,
	"number" text,
	"status" text,
	"customer_name" text,
	"customer_email" text,
	"customer_phone" text,
	"address" text,
	"is_favorite" boolean DEFAULT false,
	"is_local" boolean DEFAULT false,
	"job_type" text,
	"account_name" text,
	"location_address" text,
	"budget_cost" real,
	"actual_cost" real,
	"budget_variance" real,
	"pending_orders" real,
	"approved_orders" real,
	"open_invoices" real,
	"paid_invoices" real,
	"target_margin_pct" real,
	"custom_status" text,
	"custom_job_type" text,
	"custom_fields" jsonb,
	"travel_applies" boolean DEFAULT true,
	"geofence_lat" real,
	"geofence_lng" real,
	"geofence_radius_meters" integer DEFAULT 100,
	"client_contact_id" integer,
	"builder_id" integer,
	"scope_selections" text[],
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "jobtread_jobs_jobtread_id_unique" UNIQUE("jobtread_id")
);
--> statement-breakpoint
CREATE TABLE "jobtread_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"organization_id" text,
	"organization_name" text,
	"is_connected" boolean DEFAULT false,
	"last_sync_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobtread_time_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"jobtread_id" text NOT NULL,
	"user_id" text NOT NULL,
	"user_name" text,
	"job_id" text,
	"job_name" text,
	"job_number" text,
	"started_at" timestamp,
	"ended_at" timestamp,
	"total_hours" real,
	"notes" text,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "jobtread_time_entries_jobtread_id_unique" UNIQUE("jobtread_id")
);
--> statement-breakpoint
CREATE TABLE "jobtread_vendor_bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"jobtread_id" text NOT NULL,
	"bill_number" text,
	"vendor_name" text NOT NULL,
	"vendor_id" text,
	"job_id" text,
	"job_name" text,
	"job_number" text,
	"bill_date" text,
	"due_date" text,
	"total" real NOT NULL,
	"status" text,
	"line_items" jsonb,
	"reference" text,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "jobtread_vendor_bills_jobtread_id_unique" UNIQUE("jobtread_id")
);
--> statement-breakpoint
CREATE TABLE "jobtread_vendors" (
	"id" serial PRIMARY KEY NOT NULL,
	"jobtread_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"vendor_type" text,
	"abn" text,
	"address" text,
	"notes" text,
	"tasks_completed" integer DEFAULT 0,
	"tasks_total" integer DEFAULT 0,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "jobtread_vendors_jobtread_id_unique" UNIQUE("jobtread_id")
);
--> statement-breakpoint
CREATE TABLE "labor_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"labor_type" text NOT NULL,
	"description" text,
	"hourly_rate" real NOT NULL,
	"cost_group_path" text,
	"cost_code" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "leave_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"leave_type" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"reason" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"approved_by" text,
	"approved_at" timestamp,
	"rejection_reason" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manual_uploads" (
	"id" serial PRIMARY KEY NOT NULL,
	"uploaded_by" varchar,
	"file_name" text NOT NULL,
	"file_path" text NOT NULL,
	"content_type" text,
	"file_size" integer,
	"processed_email_id" integer,
	"status" text DEFAULT 'pending',
	"error_message" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"price_markup_pct" real DEFAULT 0,
	"parent_id" integer,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materials_catalog" (
	"id" serial PRIMARY KEY NOT NULL,
	"external_id" text,
	"name" text NOT NULL,
	"description" text,
	"category" text,
	"category_id" integer,
	"unit" text,
	"unit_cost" real DEFAULT 0,
	"unit_price" real,
	"price_markup_pct" real,
	"cost_code" text,
	"cost_type" text,
	"is_active" boolean DEFAULT true,
	"is_taxable" boolean DEFAULT true,
	"source" text,
	"last_synced_at" timestamp,
	"sku" text,
	"specifications" text,
	"notes" text,
	"aliases" text[],
	"cost_group_path" text,
	"supplier" text,
	"supplier_code" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message_threads" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"thread_type" text NOT NULL,
	"purchase_order_id" integer,
	"work_order_id" integer,
	"vendor_id" text,
	"vendor_name" text,
	"contact_id" integer,
	"contact_name" text,
	"direct_participant_id" text,
	"subject" text,
	"last_message_at" timestamp,
	"last_message_preview" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_preferences" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email" text,
	"email_on_new_invoice" boolean DEFAULT true,
	"email_on_high_value" boolean DEFAULT true,
	"high_value_threshold" real DEFAULT 5000,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar,
	"email" text,
	"invoice_pending_enabled" boolean DEFAULT true,
	"sync_failed_enabled" boolean DEFAULT true,
	"duplicate_detected_enabled" boolean DEFAULT true,
	"approval_required_enabled" boolean DEFAULT true,
	"daily_digest_enabled" boolean DEFAULT false,
	"slack_webhook_url" text,
	"teams_webhook_url" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"channel" text NOT NULL,
	"recipient_email" text,
	"recipient_user_id" varchar,
	"subject" text,
	"message" text NOT NULL,
	"payload" jsonb,
	"status" text DEFAULT 'pending',
	"sent_at" timestamp,
	"error_message" text,
	"related_email_id" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "overhead_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"amount" real NOT NULL,
	"frequency" text DEFAULT 'monthly' NOT NULL,
	"annual_amount" real NOT NULL,
	"notes" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parameter_definitions" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"expression" text NOT NULL,
	"default_values" jsonb,
	"output_unit" text,
	"category" text,
	"is_system" boolean DEFAULT false,
	"is_active" boolean DEFAULT true,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "parameter_definitions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "parameter_variables" (
	"id" serial PRIMARY KEY NOT NULL,
	"parameter_id" integer NOT NULL,
	"variable_name" text NOT NULL,
	"display_name" text NOT NULL,
	"source_type" text NOT NULL,
	"source_id" integer,
	"default_value" real DEFAULT 0,
	"unit" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"token" varchar NOT NULL,
	"expires_at" timestamp NOT NULL,
	"used_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "password_reset_tokens_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"invoice_id" integer NOT NULL,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"paid_at" timestamp NOT NULL,
	"amount" real NOT NULL,
	"reference" text,
	"notes" text,
	"reconciled_by_user_id" text,
	"reconciled_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "po_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"purchase_order_id" integer NOT NULL,
	"cost_code_id" integer,
	"budget_item_id" integer,
	"description" text NOT NULL,
	"qty" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_cost" real DEFAULT 0 NOT NULL,
	"total" real DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"contact_id" integer NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"status" text DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "portal_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "price_adjustment_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"adjustment_type" text NOT NULL,
	"material_id" integer,
	"category_id" integer,
	"category_name" text,
	"old_markup_pct" real,
	"new_markup_pct" real,
	"old_unit_cost" real,
	"new_unit_cost" real,
	"items_affected" integer DEFAULT 1,
	"adjusted_by" integer,
	"reason" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processed_email_allocations" (
	"id" serial PRIMARY KEY NOT NULL,
	"processed_email_id" integer NOT NULL,
	"line_item_index" integer NOT NULL,
	"budget_item_id" integer,
	"change_order_item_id" integer,
	"allocation_type" text DEFAULT 'budget' NOT NULL,
	"amount" real DEFAULT 0 NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processed_emails" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_email" text NOT NULL,
	"subject" text NOT NULL,
	"received_at" timestamp NOT NULL,
	"body" text,
	"attachments_text" text,
	"document_type" text,
	"vendor_name" text,
	"vendor_email" text,
	"vendor_confidence" real,
	"job_id" text,
	"job_name" text,
	"job_match_reason" text,
	"job_confidence" real,
	"extracted_job_address" text,
	"extracted_references" jsonb,
	"invoice_number" text,
	"invoice_date" text,
	"due_date" text,
	"subtotal" real,
	"gst" real,
	"total" real,
	"currency" text DEFAULT 'AUD',
	"line_items" jsonb,
	"risk_flags" jsonb,
	"overall_confidence" real,
	"ai_summary" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"is_draft" boolean DEFAULT true,
	"is_split" boolean DEFAULT false,
	"jobtread_job_id" text,
	"jobtread_vendor_id" text,
	"jobtread_response" jsonb,
	"jobtread_synced" boolean DEFAULT false,
	"xero_response" jsonb,
	"xero_synced" boolean DEFAULT false,
	"attachment_path" text,
	"attachment_name" text,
	"attachment_content_type" text,
	"duplicate_hash" text,
	"duplicate_group_id" integer,
	"duplicate_check_hash" text,
	"is_duplicate" boolean DEFAULT false,
	"duplicate_of_id" integer,
	"field_confidences" jsonb,
	"is_manual_upload" boolean DEFAULT false,
	"uploaded_by_employee_id" integer,
	"approved_by" varchar,
	"approved_at" timestamp,
	"rejected_by" varchar,
	"rejected_at" timestamp,
	"payment_status" text DEFAULT 'unpaid',
	"paid_date" timestamp,
	"paid_amount" real,
	"xero_invoice_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_order_draft_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"draft_id" integer NOT NULL,
	"description" text NOT NULL,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real,
	"amount" real,
	"catalog_item_id" integer,
	"takeoff_line_id" integer,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_order_drafts" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"name" text,
	"vendor_id" integer,
	"vendor_name" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"subtotal" real DEFAULT 0,
	"tax" real DEFAULT 0,
	"total" real DEFAULT 0,
	"notes" text,
	"source_type" text DEFAULT 'materials',
	"source_analysis_id" integer,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"purchase_order_id" integer NOT NULL,
	"description" text NOT NULL,
	"part_number" text,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real DEFAULT 0 NOT NULL,
	"amount" real DEFAULT 0 NOT NULL,
	"budget_item_id" integer,
	"parameter_id" integer,
	"takeoff_measurement_id" integer,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"po_number" text NOT NULL,
	"job_id" text,
	"job_name" text,
	"vendor_id" text,
	"vendor_name" text NOT NULL,
	"vendor_email" text,
	"vendor_phone" text,
	"delivery_address" text,
	"delivery_date" timestamp,
	"delivery_notes" text,
	"subtotal" real DEFAULT 0,
	"gst" real DEFAULT 0,
	"total" real DEFAULT 0,
	"status" text DEFAULT 'draft' NOT NULL,
	"issue_date" timestamp,
	"sent_at" timestamp,
	"confirmed_at" timestamp,
	"delivered_at" timestamp,
	"takeoff_id" integer,
	"internal_notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "purchase_orders_po_number_unique" UNIQUE("po_number")
);
--> statement-breakpoint
CREATE TABLE "quote_catalog_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"external_id" text,
	"cost_group_id" integer,
	"cost_group_path" text,
	"name" text NOT NULL,
	"description" text,
	"default_quantity" real DEFAULT 0,
	"quantity_formula" text,
	"unit" text,
	"unit_cost" real DEFAULT 0,
	"unit_cost_formula" text,
	"unit_price" real,
	"unit_price_formula" text,
	"cost_code" text,
	"cost_type" text,
	"is_taxable" boolean DEFAULT true,
	"allows_customer_write_in" boolean DEFAULT false,
	"requires_specification" boolean DEFAULT false,
	"requires_spec_approval" boolean DEFAULT true,
	"show_description" boolean DEFAULT true,
	"show_quantity" boolean DEFAULT true,
	"is_selected" boolean DEFAULT false,
	"material_catalog_id" integer,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_draft_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_draft_id" integer NOT NULL,
	"description" text NOT NULL,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_rate" real DEFAULT 0,
	"amount" real DEFAULT 0,
	"category" text,
	"included" boolean DEFAULT true,
	"takeoff_line_id" integer,
	"scope_line_item_index" integer,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_drafts" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"name" text,
	"description" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"subtotal" real DEFAULT 0,
	"margin" real DEFAULT 0,
	"margin_percent" real DEFAULT 20,
	"tax" real DEFAULT 0,
	"total" real DEFAULT 0,
	"notes" text,
	"terms_and_conditions" text,
	"source_scope_analysis_id" integer,
	"sent_at" timestamp,
	"accepted_at" timestamp,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_line_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_id" integer NOT NULL,
	"catalog_item_id" integer,
	"description" text NOT NULL,
	"category" text,
	"group_name" text,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_price" real DEFAULT 0 NOT NULL,
	"amount" real DEFAULT 0 NOT NULL,
	"formula" text,
	"is_manual" boolean DEFAULT false,
	"is_taxable" boolean DEFAULT true,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_param_values" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_id" integer NOT NULL,
	"parameter_name" text NOT NULL,
	"value" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_scope_sections" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_id" integer NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_scope_selections" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_id" integer NOT NULL,
	"node_id" integer NOT NULL,
	"is_selected" boolean DEFAULT true,
	"selected_option_id" integer,
	"generated_text" text,
	"notes" text,
	"quantity" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_takeoff_params" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'number' NOT NULL,
	"unit" text,
	"formula" text,
	"options" text,
	"default_value" text,
	"category" text,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_number" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text,
	"customer_phone" text,
	"customer_address" text,
	"job_id" text,
	"job_name" text,
	"job_address" text,
	"title" text NOT NULL,
	"description" text,
	"subtotal" real DEFAULT 0,
	"gst" real DEFAULT 0,
	"total" real DEFAULT 0,
	"status" text DEFAULT 'draft' NOT NULL,
	"issue_date" timestamp,
	"expiry_date" timestamp,
	"accepted_at" timestamp,
	"rejected_at" timestamp,
	"internal_notes" text,
	"terms_and_conditions" text,
	"scope_text" text,
	"pdf_storage_key" text,
	"created_by" text,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "quotes_quote_number_unique" UNIQUE("quote_number")
);
--> statement-breakpoint
CREATE TABLE "quoting_parameters" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"param_type" text NOT NULL,
	"measurement_type" text,
	"color" text,
	"default_value" text,
	"unit" text,
	"formula" text,
	"options" text,
	"section" text,
	"sort_order" integer DEFAULT 0,
	"is_system" boolean DEFAULT false,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reimbursements" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"amount" real NOT NULL,
	"receipt_path" text,
	"receipt_date" timestamp,
	"job_id" text,
	"job_name" text,
	"invoice_id" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"submitted_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"rejection_reason" text,
	"paid_at" timestamp,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"permissions" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "roles_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "schedule_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"assignee_type" text DEFAULT 'employee' NOT NULL,
	"employee_id" integer,
	"vendor_id" text,
	"vendor_name" text,
	"job_id" text NOT NULL,
	"job_task_id" integer,
	"assigned_date" text NOT NULL,
	"end_date" text,
	"task_type" text,
	"display_order" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schedule_milestones" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"start_date" timestamp,
	"end_date" timestamp,
	"status" text DEFAULT 'pending' NOT NULL,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scheduling_suggestions" (
	"id" serial PRIMARY KEY NOT NULL,
	"daily_log_id" integer,
	"job_id" text NOT NULL,
	"job_name" text,
	"employee_id" integer,
	"employee_name" text,
	"ai_analysis" text,
	"suggested_days" integer DEFAULT 1,
	"worker_choice" text,
	"worker_notes" text,
	"additional_employees_needed" integer DEFAULT 0,
	"status" text DEFAULT 'pending',
	"admin_notes" text,
	"processed_by_id" text,
	"processed_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scope_item_measurements" (
	"id" serial PRIMARY KEY NOT NULL,
	"scope_item_id" integer NOT NULL,
	"measurement_id" integer NOT NULL,
	"contribution_type" text DEFAULT 'add',
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scope_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"parent_id" integer,
	"sort_order" integer DEFAULT 0,
	"code" text,
	"name" text NOT NULL,
	"trade" text,
	"category" text,
	"trade_color" text DEFAULT '#6B7280',
	"unit" text DEFAULT 'sqm',
	"ai_quantity" real,
	"ai_confidence" real,
	"validated_quantity" real,
	"final_quantity" real,
	"scope_description" text,
	"scope_notes" text,
	"default_unit_cost" real,
	"default_margin_percent" real,
	"status" text DEFAULT 'proposed' NOT NULL,
	"ai_job_id" integer,
	"plan_page_number" integer,
	"is_from_ai" boolean DEFAULT false,
	"is_manually_added" boolean DEFAULT false,
	"is_deleted" boolean DEFAULT false,
	"repeat_group_id" text,
	"repeat_group_name" text,
	"repeat_count" integer DEFAULT 1,
	"is_repeat_template" boolean DEFAULT false,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scope_nodes" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"node_type" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"quote_group_id" integer,
	"line_item_category" text,
	"config" text,
	"sort_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scope_of_works" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer,
	"job_id" text,
	"job_name" text,
	"name" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"content" text,
	"scope_items" jsonb,
	"project_summary" text,
	"building_type" text,
	"total_rooms" integer,
	"pages_analyzed" integer,
	"generated_at" timestamp,
	"ai_model" text DEFAULT 'gpt-4o',
	"confidence" real,
	"edited_at" timestamp,
	"edited_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scope_outputs" (
	"id" serial PRIMARY KEY NOT NULL,
	"node_id" integer NOT NULL,
	"template_text" text NOT NULL,
	"is_ai_generated" boolean DEFAULT false,
	"line_item_category" text,
	"line_item_unit" text,
	"default_unit_price" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "strike_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"default_points" integer DEFAULT 1,
	"severity" text DEFAULT 'minor' NOT NULL,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "swms_signatures" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_swms_id" integer NOT NULL,
	"employee_id" integer NOT NULL,
	"employee_name" text NOT NULL,
	"signature_data" text NOT NULL,
	"signature_path" text,
	"signed_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"lat" real,
	"lng" real,
	"ip_address" text,
	"device_info" text
);
--> statement-breakpoint
CREATE TABLE "swms_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"task_type" text NOT NULL,
	"template_path" text NOT NULL,
	"hazards" jsonb,
	"ppe_required" text[],
	"version" integer DEFAULT 1,
	"is_active" boolean DEFAULT true,
	"created_by" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_ai_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"job_type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"progress" integer DEFAULT 0,
	"started_at" timestamp,
	"completed_at" timestamp,
	"input_data" jsonb,
	"output_data" jsonb,
	"error" text,
	"retry_count" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"level" text,
	"room" text,
	"category" text,
	"item_type" text,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"color" text,
	"total_quantity" real DEFAULT 0,
	"is_locked" boolean DEFAULT false,
	"sort_order" integer DEFAULT 0,
	"scope_item_id" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"takeoff_id" integer,
	"level" text,
	"room" text,
	"item_type" text NOT NULL,
	"unit" text NOT NULL,
	"ai_qty" real,
	"user_qty" real,
	"accepted_qty" real,
	"source" text DEFAULT 'manual' NOT NULL,
	"description" text,
	"notes" text,
	"measurement_ids" jsonb,
	"rate" real,
	"amount" real,
	"is_accepted" boolean DEFAULT false,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_measurement_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"takeoff_measurement_id" integer NOT NULL,
	"takeoff_item_id" integer NOT NULL,
	"takeoff_shape_id" integer,
	"confidence" text NOT NULL,
	"match_reason" text,
	"batch_id" text NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE "takeoff_measurements" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"page_id" integer,
	"name" text NOT NULL,
	"measurement_type" text NOT NULL,
	"category" text DEFAULT 'other',
	"level" text,
	"room" text,
	"item_type" text,
	"value" real NOT NULL,
	"unit" text NOT NULL,
	"height_mm" real,
	"length_mm" real,
	"rate" real,
	"width" real,
	"height" real,
	"material_name" text,
	"material_quantity" real,
	"material_unit" text,
	"waste_factor" real DEFAULT 1.1,
	"mm_per_px" real,
	"coordinates" jsonb,
	"color" text DEFAULT '#6B7280',
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_migration_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"migrated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"items_created" integer DEFAULT 0,
	"shapes_created" integer DEFAULT 0,
	"measurements_processed" integer DEFAULT 0,
	"notes" text,
	CONSTRAINT "takeoff_migration_log_takeoff_id_unique" UNIQUE("takeoff_id")
);
--> statement-breakpoint
CREATE TABLE "takeoff_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"takeoff_id" integer NOT NULL,
	"page_number" integer NOT NULL,
	"page_name" text,
	"pixels_per_unit" real,
	"scale_unit" text DEFAULT 'mm',
	"calibration_line" jsonb,
	"pdf_width" real,
	"pdf_height" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_parameters" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"takeoff_id" integer,
	"name" text NOT NULL,
	"param_type" text DEFAULT 'number' NOT NULL,
	"value" real,
	"unit" text,
	"formula" text,
	"picklist_options" jsonb,
	"selected_option" text,
	"measurement_ids" jsonb,
	"category" text,
	"trade_color" text DEFAULT '#6B7280',
	"description" text,
	"is_from_catalog" boolean DEFAULT false,
	"catalog_parameter_id" integer,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoff_shapes" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"page_id" integer,
	"shape_type" text NOT NULL,
	"coordinates" jsonb NOT NULL,
	"calculated_value" real,
	"mm_per_px" real,
	"label" text,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "takeoffs" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"job_id" text,
	"job_name" text,
	"quote_id" integer,
	"plan_file_name" text,
	"plan_file_path" text,
	"plan_content_type" text,
	"scale_ratio" real,
	"scale_unit" text DEFAULT 'mm',
	"scale_source" text DEFAULT 'manual',
	"pixels_per_unit" real,
	"ai_analysis_status" text DEFAULT 'none',
	"ai_detected_scale" text,
	"ai_material_list" jsonb,
	"ai_takeoff_items" jsonb,
	"ai_scope_generated" boolean DEFAULT false,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_template_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"task_template_id" integer NOT NULL,
	"title" text NOT NULL,
	"default_duration_days" integer DEFAULT 1,
	"sequence_order" integer DEFAULT 0,
	"vendor_visible_default" boolean DEFAULT false,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'todo' NOT NULL,
	"start_date" timestamp,
	"due_date" timestamp,
	"assigned_user_id" text,
	"assigned_vendor_id" integer,
	"visibility" text DEFAULT 'internal' NOT NULL,
	"depends_on_task_id" integer,
	"sort_order" integer DEFAULT 0,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "time_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"job_id" text,
	"job_name" text,
	"task" text,
	"clock_in" timestamp NOT NULL,
	"clock_out" timestamp,
	"clock_in_lat" real,
	"clock_in_lng" real,
	"clock_in_address" text,
	"clock_out_lat" real,
	"clock_out_lng" real,
	"clock_out_address" text,
	"break_minutes" integer DEFAULT 0,
	"total_hours" real,
	"notes" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"approved_by" text,
	"approved_at" timestamp,
	"rejection_reason" text,
	"geofence_status_in" text,
	"geofence_distance_in_meters" real,
	"geofence_status_out" text,
	"geofence_distance_out_meters" real,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "travel_segments" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"job_id" text,
	"job_name" text,
	"from_job_id" text,
	"from_job_name" text,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp,
	"start_lat" real,
	"start_lng" real,
	"start_address" text,
	"end_lat" real,
	"end_lng" real,
	"end_address" text,
	"distance_km" real,
	"manual_distance_override" boolean DEFAULT false,
	"travel_hours" real,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"notes" text,
	"approved_by" text,
	"approved_at" timestamp,
	"rejection_reason" text,
	"linked_time_entry_id" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"display_name" text,
	"email" text,
	"role_id" integer,
	"approval_limit" real,
	"is_active" boolean DEFAULT true,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" varchar,
	"email" varchar,
	"password" varchar,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"role" varchar DEFAULT 'field_worker',
	"is_active" boolean DEFAULT true,
	"email_verified" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "vendor_aliases" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_name" text NOT NULL,
	"alias_name" text NOT NULL,
	"jobtread_vendor_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_bill_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_bill_id" integer NOT NULL,
	"source_type" text NOT NULL,
	"source_id" integer NOT NULL,
	"description" text NOT NULL,
	"qty" real DEFAULT 1 NOT NULL,
	"unit" text,
	"unit_cost" real DEFAULT 0 NOT NULL,
	"amount" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"vendor_id" text NOT NULL,
	"bill_number" text NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"received_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"approved_at" timestamp,
	"approved_by_user_id" text,
	"total" real DEFAULT 0 NOT NULL,
	"notes" text,
	"attachment_path" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_compliance_docs" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_id" text NOT NULL,
	"doc_type" text NOT NULL,
	"expiry_date" timestamp,
	"file_path" text NOT NULL,
	"status" text DEFAULT 'valid' NOT NULL,
	"uploaded_by" integer,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_payment_allocations" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_payment_id" integer NOT NULL,
	"vendor_bill_id" integer NOT NULL,
	"amount_applied" real NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_id" text NOT NULL,
	"payment_date" timestamp NOT NULL,
	"amount_total" real NOT NULL,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"payment_reference" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_remittances" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_payment_id" integer NOT NULL,
	"sent_at" timestamp,
	"sent_via" text,
	"recipient_email" text,
	"pdf_file_path" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_rules" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_name_pattern" text NOT NULL,
	"default_job_id" text,
	"default_job_name" text,
	"default_account_code" text,
	"default_category" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"status" text DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "vendor_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "weekly_hours_compliance" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"week_start" timestamp NOT NULL,
	"week_end" timestamp NOT NULL,
	"total_hours" real DEFAULT 0 NOT NULL,
	"target_hours" real DEFAULT 38 NOT NULL,
	"monthly_rolling_average" real,
	"is_compliant" boolean DEFAULT false,
	"notification_sent" boolean DEFAULT false,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"vendor_id" text NOT NULL,
	"number" text NOT NULL,
	"scope" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"start_target" timestamp,
	"finish_target" timestamp,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "xero_bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"xero_invoice_id" text NOT NULL,
	"invoice_number" text,
	"vendor_name" text NOT NULL,
	"vendor_id" text,
	"invoice_date" text,
	"due_date" text,
	"total" real NOT NULL,
	"subtotal" real,
	"tax_amount" real,
	"currency_code" text DEFAULT 'AUD',
	"status" text,
	"amount_paid" real DEFAULT 0,
	"amount_due" real,
	"fully_paid_on_date" text,
	"line_items" jsonb,
	"reference" text,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "xero_bills_xero_invoice_id_unique" UNIQUE("xero_invoice_id")
);
--> statement-breakpoint
CREATE TABLE "xero_profit_loss_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" varchar,
	"report_name" text NOT NULL,
	"from_date" text NOT NULL,
	"to_date" text NOT NULL,
	"total_revenue" real DEFAULT 0 NOT NULL,
	"total_expenses" real DEFAULT 0 NOT NULL,
	"gross_profit" real DEFAULT 0 NOT NULL,
	"net_profit" real DEFAULT 0 NOT NULL,
	"operating_expenses" real DEFAULT 0 NOT NULL,
	"raw_data" jsonb,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "xero_sales_invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"xero_invoice_id" text NOT NULL,
	"invoice_number" text,
	"customer_name" text NOT NULL,
	"customer_id" text,
	"invoice_date" text,
	"due_date" text,
	"total" real NOT NULL,
	"subtotal" real,
	"tax_amount" real,
	"currency_code" text DEFAULT 'AUD',
	"status" text,
	"amount_paid" real DEFAULT 0,
	"amount_due" real,
	"fully_paid_on_date" text,
	"line_items" jsonb,
	"reference" text,
	"last_fetched_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "xero_sales_invoices_xero_invoice_id_unique" UNIQUE("xero_invoice_id")
);
--> statement-breakpoint
CREATE TABLE "xero_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"tenant_id" text,
	"tenant_name" text,
	"scope" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "approval_actions" ADD CONSTRAINT "approval_actions_email_id_processed_emails_id_fk" FOREIGN KEY ("email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_actions" ADD CONSTRAINT "approval_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_rules" ADD CONSTRAINT "approval_rules_required_role_id_roles_id_fk" FOREIGN KEY ("required_role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_cost_code_id_cost_codes_id_fk" FOREIGN KEY ("cost_code_id") REFERENCES "public"."cost_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_labor_rate_id_labor_rates_id_fk" FOREIGN KEY ("labor_rate_id") REFERENCES "public"."labor_rates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_order_items" ADD CONSTRAINT "change_order_items_change_order_id_change_orders_id_fk" FOREIGN KEY ("change_order_id") REFERENCES "public"."change_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_order_items" ADD CONSTRAINT "change_order_items_cost_code_id_cost_codes_id_fk" FOREIGN KEY ("cost_code_id") REFERENCES "public"."cost_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_estimate_id_estimates_id_fk" FOREIGN KEY ("estimate_id") REFERENCES "public"."estimates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_transactions" ADD CONSTRAINT "employee_transactions_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estimate_items" ADD CONSTRAINT "estimate_items_estimate_id_estimates_id_fk" FOREIGN KEY ("estimate_id") REFERENCES "public"."estimates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_feedback" ADD CONSTRAINT "extraction_feedback_email_id_processed_emails_id_fk" FOREIGN KEY ("email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "general_files" ADD CONSTRAINT "general_files_folder_id_file_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."file_folders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_attachments" ADD CONSTRAINT "invoice_attachments_email_id_processed_emails_id_fk" FOREIGN KEY ("email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_budget_item_id_budget_items_id_fk" FOREIGN KEY ("budget_item_id") REFERENCES "public"."budget_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_splits" ADD CONSTRAINT "invoice_splits_email_id_processed_emails_id_fk" FOREIGN KEY ("email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_members" ADD CONSTRAINT "job_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_messages" ADD CONSTRAINT "job_messages_thread_id_message_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."message_threads"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_portal_access" ADD CONSTRAINT "job_portal_access_portal_user_id_portal_users_id_fk" FOREIGN KEY ("portal_user_id") REFERENCES "public"."portal_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobtread_jobs" ADD CONSTRAINT "jobtread_jobs_builder_id_builders_id_fk" FOREIGN KEY ("builder_id") REFERENCES "public"."builders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_uploads" ADD CONSTRAINT "manual_uploads_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_uploads" ADD CONSTRAINT "manual_uploads_processed_email_id_processed_emails_id_fk" FOREIGN KEY ("processed_email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_related_email_id_processed_emails_id_fk" FOREIGN KEY ("related_email_id") REFERENCES "public"."processed_emails"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "po_items" ADD CONSTRAINT "po_items_purchase_order_id_purchase_orders_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_users" ADD CONSTRAINT "portal_users_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "processed_email_allocations" ADD CONSTRAINT "processed_email_allocations_processed_email_id_processed_emails_id_fk" FOREIGN KEY ("processed_email_id") REFERENCES "public"."processed_emails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_items" ADD CONSTRAINT "takeoff_items_takeoff_id_takeoffs_id_fk" FOREIGN KEY ("takeoff_id") REFERENCES "public"."takeoffs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_measurement_links" ADD CONSTRAINT "takeoff_measurement_links_takeoff_id_takeoffs_id_fk" FOREIGN KEY ("takeoff_id") REFERENCES "public"."takeoffs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_measurement_links" ADD CONSTRAINT "takeoff_measurement_links_takeoff_measurement_id_takeoff_measurements_id_fk" FOREIGN KEY ("takeoff_measurement_id") REFERENCES "public"."takeoff_measurements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_measurement_links" ADD CONSTRAINT "takeoff_measurement_links_takeoff_item_id_takeoff_items_id_fk" FOREIGN KEY ("takeoff_item_id") REFERENCES "public"."takeoff_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_measurement_links" ADD CONSTRAINT "takeoff_measurement_links_takeoff_shape_id_takeoff_shapes_id_fk" FOREIGN KEY ("takeoff_shape_id") REFERENCES "public"."takeoff_shapes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_shapes" ADD CONSTRAINT "takeoff_shapes_item_id_takeoff_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."takeoff_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_shapes" ADD CONSTRAINT "takeoff_shapes_page_id_takeoff_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."takeoff_pages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_template_items" ADD CONSTRAINT "task_template_items_task_template_id_task_templates_id_fk" FOREIGN KEY ("task_template_id") REFERENCES "public"."task_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_bill_items" ADD CONSTRAINT "vendor_bill_items_vendor_bill_id_vendor_bills_id_fk" FOREIGN KEY ("vendor_bill_id") REFERENCES "public"."vendor_bills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payment_allocations" ADD CONSTRAINT "vendor_payment_allocations_vendor_payment_id_vendor_payments_id_fk" FOREIGN KEY ("vendor_payment_id") REFERENCES "public"."vendor_payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payment_allocations" ADD CONSTRAINT "vendor_payment_allocations_vendor_bill_id_vendor_bills_id_fk" FOREIGN KEY ("vendor_bill_id") REFERENCES "public"."vendor_bills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_remittances" ADD CONSTRAINT "vendor_remittances_vendor_payment_id_vendor_payments_id_fk" FOREIGN KEY ("vendor_payment_id") REFERENCES "public"."vendor_payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_week_unique_idx" ON "weekly_hours_compliance" USING btree ("employee_id","week_start");