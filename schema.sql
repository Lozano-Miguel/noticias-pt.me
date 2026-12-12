--
-- PostgreSQL database dump
--

\restrict 5FsJ9llohjiPDvJV0nIrLIUynHvz95vhCu6Bl4grExi2adzwrPYPqVtxUAB3Sff

-- Dumped from database version 16.13
-- Dumped by pg_dump version 18.4 (Ubuntu 18.4-1.pgdg24.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    url text NOT NULL,
    image_url text,
    published_at timestamp with time zone,
    source text NOT NULL,
    category text DEFAULT 'Geral'::text,
    created_at timestamp with time zone DEFAULT now(),
    is_paywall boolean DEFAULT false
);


--
-- Name: editions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.editions (
    edition_date date NOT NULL,
    summary_id uuid NOT NULL,
    article_count integer,
    source_count integer,
    top_story jsonb,
    names jsonb,
    stats_computed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: headline_archive; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.headline_archive (
    url text NOT NULL,
    title text NOT NULL,
    source text NOT NULL,
    category text,
    published_at timestamp with time zone,
    created_at timestamp with time zone,
    archived_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: newsletter_subscribers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletter_subscribers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    subscribed_at timestamp with time zone DEFAULT now(),
    active boolean DEFAULT false,
    confirmed_at timestamp with time zone
);


--
-- Name: summaries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.summaries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    points jsonb
);


--
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);


--
-- Name: articles articles_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_url_key UNIQUE (url);


--
-- Name: newsletter_subscribers newsletter_subscribers_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_email_key UNIQUE (email);


--
-- Name: newsletter_subscribers newsletter_subscribers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_pkey PRIMARY KEY (id);


--
-- Name: summaries summaries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.summaries
    ADD CONSTRAINT summaries_pkey PRIMARY KEY (id);


--
-- Name: editions editions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.editions
    ADD CONSTRAINT editions_pkey PRIMARY KEY (edition_date);


--
-- Name: headline_archive headline_archive_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.headline_archive
    ADD CONSTRAINT headline_archive_pkey PRIMARY KEY (url);


--
-- Name: headline_archive_archived_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX headline_archive_archived_at_idx ON public.headline_archive USING btree (archived_at);


--
-- Name: editions editions_summary_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.editions
    ADD CONSTRAINT editions_summary_id_fkey FOREIGN KEY (summary_id) REFERENCES public.summaries(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict 5FsJ9llohjiPDvJV0nIrLIUynHvz95vhCu6Bl4grExi2adzwrPYPqVtxUAB3Sff

