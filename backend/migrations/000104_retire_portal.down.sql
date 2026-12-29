CREATE TABLE featured_content (
    content_id integer NOT NULL,
    title character varying(200) NOT NULL,
    summary character varying(500),
    cover_image character varying(500),
    content text,
    category character varying(20) DEFAULT 'industry'::character varying NOT NULL,
    source character varying(100),
    status smallint DEFAULT 0 NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    scheduled_at timestamp with time zone,
    content_type character varying(16) DEFAULT 'markdown'::character varying NOT NULL,
    docx_url text DEFAULT ''::text NOT NULL,
    language character varying(8) DEFAULT 'zh'::character varying NOT NULL,
    CONSTRAINT chk_featured_content_content_type CHECK (((content_type)::text = ANY (ARRAY[('markdown'::character varying)::text, ('docx'::character varying)::text]))),
    CONSTRAINT chk_featured_content_scheduled_not_published CHECK ((NOT ((status = 1) AND (scheduled_at IS NOT NULL)))),
    CONSTRAINT featured_content_language_check CHECK (((language)::text = ANY ((ARRAY['zh'::character varying, 'en'::character varying, 'ru'::character varying])::text[])))
);

ALTER TABLE featured_content ALTER COLUMN content_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME featured_content_content_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE featured_docx_conversion (
    docx_url character varying(500) NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    error text DEFAULT ''::text NOT NULL,
    blocks jsonb,
    media jsonb DEFAULT '[]'::jsonb NOT NULL,
    attempted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT featured_docx_conversion_check CHECK ((((status)::text <> 'ready'::text) OR (blocks IS NOT NULL))),
    CONSTRAINT featured_docx_conversion_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'ready'::character varying, 'failed'::character varying])::text[])))
);

CREATE TABLE portal_industries (
    id text NOT NULL,
    names jsonb,
    icon text,
    cover text,
    rank integer,
    enabled boolean,
    version integer
);

CREATE TABLE portal_media (
    id text NOT NULL,
    name text,
    original text,
    video boolean,
    bytes bigint,
    width integer,
    height integer,
    duration double precision,
    codec text,
    state text,
    auth text,
    notes text,
    source text,
    tags text,
    taken text,
    uploader text,
    audio boolean,
    subtitle boolean,
    poster double precision,
    focus integer,
    version integer,
    created_at timestamp with time zone
);

CREATE TABLE portal_media_jobs (
    id text NOT NULL,
    until timestamp with time zone,
    attempts integer,
    lease text
);

CREATE TABLE portal_media_variants (
    id text NOT NULL,
    name text NOT NULL,
    path text
);

CREATE TABLE portal_product_imports (
    id character varying(64) NOT NULL,
    actor integer NOT NULL,
    draft jsonb NOT NULL,
    result jsonb,
    expires_at timestamp with time zone NOT NULL
);

CREATE TABLE portal_product_media (
    id character varying(64) NOT NULL,
    type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    storage_url text DEFAULT ''::text NOT NULL,
    byte_size bigint DEFAULT 0 NOT NULL
);

CREATE TABLE portal_product_number_counter (
    id integer NOT NULL,
    last_number bigint NOT NULL,
    CONSTRAINT portal_product_number_counter_id_check CHECK ((id = 1)),
    CONSTRAINT portal_product_number_counter_last_number_check CHECK ((last_number > 0))
);

CREATE TABLE portal_product_translations (
    code character varying(64) NOT NULL,
    status text NOT NULL,
    reason text DEFAULT ''::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    ready_at timestamp with time zone NOT NULL,
    lease text DEFAULT ''::text NOT NULL,
    generated jsonb,
    targets jsonb,
    accepted jsonb
);

CREATE TABLE portal_products (
    code character varying(64) NOT NULL,
    draft jsonb NOT NULL,
    live jsonb NOT NULL,
    published boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE portal_showcase_relations (
    code text NOT NULL,
    kind text NOT NULL,
    target text NOT NULL
);

CREATE TABLE portal_showcase_translation_jobs (
    id text NOT NULL,
    until timestamp with time zone,
    attempts integer,
    lease text,
    code text,
    field text
);

CREATE TABLE portal_showcases (
    code text NOT NULL,
    kind text NOT NULL,
    draft jsonb NOT NULL,
    live jsonb,
    published_at timestamp with time zone,
    version integer NOT NULL,
    verified boolean,
    notes text,
    status jsonb,
    updated_at timestamp with time zone
);

ALTER TABLE ONLY featured_content
    ADD CONSTRAINT featured_content_pkey PRIMARY KEY (content_id);

ALTER TABLE ONLY featured_docx_conversion
    ADD CONSTRAINT featured_docx_conversion_pkey PRIMARY KEY (docx_url);

ALTER TABLE ONLY portal_industries
    ADD CONSTRAINT portal_industries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_media_jobs
    ADD CONSTRAINT portal_media_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_media
    ADD CONSTRAINT portal_media_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_media_variants
    ADD CONSTRAINT portal_media_variants_pkey PRIMARY KEY (id, name);

ALTER TABLE ONLY portal_product_imports
    ADD CONSTRAINT portal_product_imports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_product_media
    ADD CONSTRAINT portal_product_media_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_product_number_counter
    ADD CONSTRAINT portal_product_number_counter_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_product_translations
    ADD CONSTRAINT portal_product_translations_pkey PRIMARY KEY (code);

ALTER TABLE ONLY portal_products
    ADD CONSTRAINT portal_products_pkey PRIMARY KEY (code);

ALTER TABLE ONLY portal_showcase_relations
    ADD CONSTRAINT portal_showcase_relations_pkey PRIMARY KEY (code, kind, target);

ALTER TABLE ONLY portal_showcase_translation_jobs
    ADD CONSTRAINT portal_showcase_translation_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portal_showcases
    ADD CONSTRAINT portal_showcases_pkey PRIMARY KEY (code);

CREATE INDEX idx_featured_content_category ON featured_content USING btree (category);

CREATE INDEX idx_featured_content_language_category ON featured_content USING btree (language, category);

CREATE INDEX idx_featured_content_published ON featured_content USING btree (published_at DESC);

CREATE INDEX idx_featured_content_scheduled_at ON featured_content USING btree (scheduled_at) WHERE (scheduled_at IS NOT NULL);

CREATE INDEX idx_featured_content_status ON featured_content USING btree (status);

CREATE INDEX idx_featured_docx_conversion_status ON featured_docx_conversion USING btree (status);

CREATE INDEX portal_product_media_storage_url_idx ON portal_product_media USING btree (storage_url) WHERE (storage_url <> ''::text);

CREATE INDEX portal_product_translations_ready_idx ON portal_product_translations USING btree (ready_at, code) WHERE (status = ANY (ARRAY['queued'::text, 'running'::text]));

CREATE INDEX portal_products_live_category ON portal_products USING btree (((live ->> 'category'::text))) WHERE published;

CREATE INDEX portal_products_live_cover ON portal_products USING btree (((live ->> 'cover'::text))) WHERE published;

CREATE INDEX portal_reverse_relation ON portal_showcase_relations USING btree (kind, target);

CREATE UNIQUE INDEX portal_showcase_slug ON portal_showcases USING btree (kind, ((draft ->> 'slug'::text)));

CREATE INDEX portal_translation_due ON portal_showcase_translation_jobs USING btree (until);

ALTER TABLE ONLY portal_media_jobs
    ADD CONSTRAINT portal_media_jobs_id_fkey FOREIGN KEY (id) REFERENCES portal_media(id);

ALTER TABLE ONLY portal_media_variants
    ADD CONSTRAINT portal_media_variants_id_fkey FOREIGN KEY (id) REFERENCES portal_media(id);

ALTER TABLE ONLY portal_product_translations
    ADD CONSTRAINT portal_product_translations_code_fkey FOREIGN KEY (code) REFERENCES portal_products(code) ON DELETE CASCADE;

ALTER TABLE ONLY portal_showcase_relations
    ADD CONSTRAINT portal_showcase_relations_code_fkey FOREIGN KEY (code) REFERENCES portal_showcases(code);

ALTER TABLE ONLY portal_showcase_translation_jobs
    ADD CONSTRAINT portal_showcase_translation_jobs_code_fkey FOREIGN KEY (code) REFERENCES portal_showcases(code);
