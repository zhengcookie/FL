DELETE FROM ai_feature_bindings WHERE feature_key = 'portal_product_translate';

DROP INDEX portal_showcase_slug;

DROP TABLE
    portal_showcase_translation_jobs,
    portal_showcase_relations,
    portal_showcases,
    portal_industries,
    portal_media_jobs,
    portal_media_variants,
    portal_media,
    portal_product_translations,
    portal_product_imports,
    portal_product_number_counter,
    portal_product_media,
    portal_products,
    featured_docx_conversion,
    featured_content;
