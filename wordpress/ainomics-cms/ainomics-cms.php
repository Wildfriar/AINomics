<?php
/**
 * Plugin Name: AINomics CMS
 * Description: Custom post types, meta fields and REST exposure for the AINomics content model (news stories, research articles, tools). Everything is exposed via the WP REST API so a headless front end can read it.
 * Version: 0.1.0
 * Author: AINomics
 * License: MIT
 */

if ( ! defined( 'ABSPATH' ) ) exit;

/* ---------------------------------------------------------------------
 * 1. Post types
 * ------------------------------------------------------------------ */
add_action( 'init', function() {

    /* news_story — weekly news stories */
    register_post_type( 'news_story', array(
        'labels' => array(
            'name'               => 'News Stories',
            'singular_name'      => 'News Story',
            'add_new_item'       => 'Add News Story',
            'edit_item'          => 'Edit News Story',
            'new_item'           => 'New News Story',
            'view_item'          => 'View News Story',
            'search_items'       => 'Search News Stories',
            'menu_name'          => 'News',
        ),
        'public'              => true,
        'show_in_rest'        => true,
        'rest_base'           => 'news',
        'has_archive'         => 'news',
        'rewrite'             => array( 'slug' => 'news', 'with_front' => false ),
        'supports'            => array( 'title', 'editor', 'excerpt', 'revisions', 'custom-fields' ),
        'menu_icon'           => 'dashicons-megaphone',
        'menu_position'       => 5,
    ) );

    /* research_article — long-form research */
    register_post_type( 'research_article', array(
        'labels' => array(
            'name'               => 'Research Articles',
            'singular_name'      => 'Research Article',
            'add_new_item'       => 'Add Research Article',
            'edit_item'          => 'Edit Research Article',
            'new_item'           => 'New Research Article',
            'view_item'          => 'View Research Article',
            'search_items'       => 'Search Research Articles',
            'menu_name'          => 'Research',
        ),
        'public'              => true,
        'show_in_rest'        => true,
        'rest_base'           => 'articles',
        'has_archive'         => 'articles',
        'rewrite'             => array( 'slug' => 'articles', 'with_front' => false ),
        'supports'            => array( 'title', 'editor', 'excerpt', 'revisions', 'custom-fields' ),
        'menu_icon'           => 'dashicons-book-alt',
        'menu_position'       => 6,
    ) );

    /* ai_tool — calculators and tools */
    register_post_type( 'ai_tool', array(
        'labels' => array(
            'name'               => 'Tools',
            'singular_name'      => 'Tool',
            'add_new_item'       => 'Add Tool',
            'edit_item'          => 'Edit Tool',
            'new_item'           => 'New Tool',
            'view_item'          => 'View Tool',
            'search_items'       => 'Search Tools',
            'menu_name'          => 'Tools',
        ),
        'public'              => true,
        'show_in_rest'        => true,
        'rest_base'           => 'tools',
        'has_archive'         => 'tools',
        'rewrite'             => array( 'slug' => 'tools', 'with_front' => false ),
        'supports'            => array( 'title', 'editor', 'excerpt', 'revisions', 'custom-fields' ),
        'menu_icon'           => 'dashicons-chart-line',
        'menu_position'       => 7,
    ) );

    /* ---------------------------------------------------------------
     * 2. Taxonomies
     * ------------------------------------------------------------ */
    register_taxonomy( 'news_section', 'news_story', array(
        'labels'       => array( 'name' => 'Sections', 'singular_name' => 'Section' ),
        'public'       => true,
        'hierarchical' => false,
        'show_in_rest' => true,
        'rest_base'    => 'news-sections',
        'rewrite'      => array( 'slug' => 'section', 'with_front' => false ),
    ) );

    register_taxonomy( 'news_topic', 'news_story', array(
        'labels'       => array( 'name' => 'Topics', 'singular_name' => 'Topic' ),
        'public'       => true,
        'hierarchical' => false,
        'show_in_rest' => true,
        'rest_base'    => 'news-topics',
        'rewrite'      => array( 'slug' => 'topic', 'with_front' => false ),
    ) );

    register_taxonomy( 'tool_sector', 'ai_tool', array(
        'labels'       => array( 'name' => 'Sectors', 'singular_name' => 'Sector' ),
        'public'       => true,
        'hierarchical' => false,
        'show_in_rest' => true,
        'rest_base'    => 'tool-sectors',
    ) );

    /* ---------------------------------------------------------------
     * 3. Post meta (exposed to REST)
     * ------------------------------------------------------------ */

    /* Shared SEO meta on every type */
    $seo_types = array( 'news_story', 'research_article', 'ai_tool' );
    $seo_fields = array(
        'seo_description' => 'Meta description (155 chars)',
        'seo_og_image'    => 'Open Graph image URL override',
        'seo_canonical'   => 'Canonical URL override',
    );
    foreach ( $seo_types as $pt ) {
        foreach ( $seo_fields as $key => $desc ) {
            register_post_meta( $pt, $key, array(
                'type'          => 'string',
                'description'   => $desc,
                'single'        => true,
                'show_in_rest'  => true,
                'auth_callback' => function() { return current_user_can( 'edit_posts' ); },
            ) );
        }
    }

    /* news_story meta */
    $news_meta = array(
        'news_dek'       => array( 'string', 'One-sentence standfirst' ),
        'news_week_date' => array( 'string', 'ISO week date (YYYY-MM-DD, the Monday)' ),
        'news_week_label'=> array( 'string', 'Human-readable week label' ),
        'news_sources'   => array( 'array',  'Array of [label, url] pairs' ),
    );
    foreach ( $news_meta as $key => $def ) {
        register_post_meta( 'news_story', $key, array(
            'type'          => $def[0],
            'description'   => $def[1],
            'single'        => true,
            'show_in_rest'  => $def[0] === 'array'
                ? array( 'schema' => array(
                    'type'  => 'array',
                    'items' => array(
                        'type'  => 'array',
                        'items' => array( 'type' => 'string' ),
                    ),
                ) )
                : true,
            'auth_callback' => function() { return current_user_can( 'edit_posts' ); },
        ) );
    }

    /* research_article meta */
    $article_meta = array(
        'article_dek'       => array( 'string', 'One-paragraph standfirst' ),
        'article_kicker'    => array( 'string', 'Short kicker above headline' ),
        'article_read_time' => array( 'string', 'Human-readable read time (e.g. "9 min read")' ),
        'article_stats'     => array( 'array',  'Array of [value, label] pairs for the stats bar' ),
    );
    foreach ( $article_meta as $key => $def ) {
        register_post_meta( 'research_article', $key, array(
            'type'          => $def[0],
            'description'   => $def[1],
            'single'        => true,
            'show_in_rest'  => $def[0] === 'array'
                ? array( 'schema' => array(
                    'type'  => 'array',
                    'items' => array(
                        'type'  => 'array',
                        'items' => array( 'type' => 'string' ),
                    ),
                ) )
                : true,
            'auth_callback' => function() { return current_user_can( 'edit_posts' ); },
        ) );
    }

    /* ai_tool meta */
    $tool_meta = array(
        'tool_slug'   => array( 'string', 'Tool ID slug used by the front-end renderer' ),
        'tool_status' => array( 'string', 'Live, Preview, or Coming soon' ),
        'tool_who'    => array( 'string', 'Who this tool is for' ),
        'tool_dek'    => array( 'string', 'One-sentence description' ),
        'tool_art'    => array( 'string', 'Art key for thumbnail' ),
    );
    foreach ( $tool_meta as $key => $def ) {
        register_post_meta( 'ai_tool', $key, array(
            'type'          => $def[0],
            'description'   => $def[1],
            'single'        => true,
            'show_in_rest'  => true,
            'auth_callback' => function() { return current_user_can( 'edit_posts' ); },
        ) );
    }

} );

/* ---------------------------------------------------------------------
 * 4. Flush rewrite rules on plugin activation / deactivation
 * ------------------------------------------------------------------ */
register_activation_hook( __FILE__, function() {
    flush_rewrite_rules();
} );
register_deactivation_hook( __FILE__, function() {
    flush_rewrite_rules();
} );

/* ---------------------------------------------------------------------
 * 5. Admin columns for easier scanning
 * ------------------------------------------------------------------ */
add_filter( 'manage_news_story_posts_columns', function( $cols ) {
    $out = array();
    foreach ( $cols as $k => $v ) {
        $out[ $k ] = $v;
        if ( $k === 'title' ) {
            $out['week'] = 'Week';
            $out['section'] = 'Section';
        }
    }
    return $out;
} );
add_action( 'manage_news_story_posts_custom_column', function( $col, $post_id ) {
    if ( $col === 'week' ) {
        echo esc_html( get_post_meta( $post_id, 'news_week_label', true ) ?: get_post_meta( $post_id, 'news_week_date', true ) );
    } elseif ( $col === 'section' ) {
        $terms = wp_get_post_terms( $post_id, 'news_section', array( 'fields' => 'names' ) );
        echo esc_html( implode( ', ', $terms ) );
    }
}, 10, 2 );

add_filter( 'manage_ai_tool_posts_columns', function( $cols ) {
    $out = array();
    foreach ( $cols as $k => $v ) {
        $out[ $k ] = $v;
        if ( $k === 'title' ) {
            $out['status_label'] = 'Status';
            $out['tool_id'] = 'Tool ID';
        }
    }
    return $out;
} );
add_action( 'manage_ai_tool_posts_custom_column', function( $col, $post_id ) {
    if ( $col === 'status_label' ) {
        echo esc_html( get_post_meta( $post_id, 'tool_status', true ) );
    } elseif ( $col === 'tool_id' ) {
        echo esc_html( get_post_meta( $post_id, 'tool_slug', true ) );
    }
}, 10, 2 );

/* ---------------------------------------------------------------------
 * 6. Convenience REST endpoint: /wp-json/ainomics/v1/site
 *    Returns global AINomics metadata (brand, tagline, release) so the
 *    front end can fetch everything in one roundtrip.
 * ------------------------------------------------------------------ */
add_action( 'rest_api_init', function() {
    register_rest_route( 'ainomics/v1', '/site', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => function() {
            return array(
                'name'        => get_bloginfo( 'name' ),
                'description' => get_bloginfo( 'description' ),
                'tagline'     => 'The Science of Financial and Economic Intelligence.',
                'url'         => home_url( '/' ),
                'release'     => gmdate( 'Y-m-d' ),
            );
        },
    ) );
} );
