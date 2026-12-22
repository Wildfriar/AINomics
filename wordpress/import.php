<?php
/**
 * AINomics content import.
 *
 * Reads news.js, articles.js and tools.js from the live site's public/
 * directory and creates one WordPress post per news story, research
 * article and tool, with all meta fields populated.
 *
 * Idempotent: re-running updates existing posts by slug.
 *
 * Usage:
 *   php import.php <path-to-public-dir>
 */

define( 'WP_USE_THEMES', false );
require __DIR__ . '/wordpress/wp-load.php';

if ( php_sapi_name() !== 'cli' ) exit( 'CLI only' );

$pub = $argv[1] ?? '';
if ( ! $pub || ! is_dir( $pub ) ) exit( "Usage: php import.php <path-to-public-dir>\n" );

echo "Importing from $pub\n";

/* ---------- 1. Parse the three JS data files ---------- */

/**
 * Very small JS-to-PHP evaluator for the AINomics data files.
 * We shell to node to convert to JSON since the files use JS object
 * literal syntax (not JSON) and backtick template literals.
 */
function js_to_data( $file, $window_key ) {
    $script = sprintf(
        'const f=require("fs");const src=f.readFileSync(%s,"utf8");const window={};eval(src);process.stdout.write(JSON.stringify(window[%s]));',
        var_export( $file, true ),
        var_export( $window_key, true )
    );
    $tmp = tempnam( sys_get_temp_dir(), 'js2j' );
    file_put_contents( $tmp, $script );
    $json = shell_exec( "node " . escapeshellarg( $tmp ) );
    unlink( $tmp );
    return json_decode( $json, true );
}

$news     = js_to_data( "$pub/news.js",     'NEWS' );
$articles = js_to_data( "$pub/articles.js", 'ARTICLES' );
$toolsWin = js_to_data( "$pub/tools.js",    'TOOLS' );
$tools    = $toolsWin['list'] ?? array();

printf( "Parsed: %d news weeks, %d articles, %d tools\n",
    count( $news ), count( $articles ), count( $tools ) );

/* ---------- 2. Helpers ---------- */

function upsert_post( $post_type, $slug, $args, $meta, $terms = array() ) {
    $existing = get_page_by_path( $slug, OBJECT, $post_type );
    $args['post_type']   = $post_type;
    $args['post_name']   = $slug;
    $args['post_status'] = 'publish';
    if ( $existing ) {
        $args['ID'] = $existing->ID;
        $post_id = wp_update_post( $args, true );
    } else {
        $post_id = wp_insert_post( $args, true );
    }
    if ( is_wp_error( $post_id ) ) {
        echo "  ERROR: " . $post_id->get_error_message() . "\n";
        return false;
    }
    foreach ( $meta as $k => $v ) {
        if ( $v === null || $v === '' || $v === array() ) {
            delete_post_meta( $post_id, $k );
        } else {
            update_post_meta( $post_id, $k, $v );
        }
    }
    foreach ( $terms as $tax => $term_list ) {
        wp_set_object_terms( $post_id, $term_list, $tax, false );
    }
    return $post_id;
}

function trunc( $s, $n ) {
    $s = trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( $s ) ) );
    if ( mb_strlen( $s ) <= $n ) return $s;
    return mb_substr( $s, 0, $n - 1 ) . '…';
}

/* ---------- 3. Import news stories ---------- */

$news_count = 0;
foreach ( $news as $week ) {
    $pos = 0;
    foreach ( ( $week['stories'] ?? array() ) as $story ) {
        $slug = $story['slug'];
        $args = array(
            'post_title'   => $story['title'],
            'post_content' => $story['body'],
            'post_excerpt' => $story['dek'] ?? '',
            'post_date'    => $week['week'] . ' 09:00:00',
            'menu_order'   => $pos++, // preserve lead-story order within the week
        );
        $meta = array(
            'news_dek'        => $story['dek'] ?? '',
            'news_week_date'  => $week['week'],
            'news_week_label' => $week['label'],
            'news_sources'    => $story['sources'] ?? array(),
            'seo_description' => trunc( $story['dek'] ?? $story['body'], 155 ),
        );
        $terms = array();
        if ( ! empty( $story['section'] ) ) {
            $terms['news_section'] = array( $story['section'] );
        }
        if ( ! empty( $story['topic'] ) ) {
            $terms['news_topic'] = array( $story['topic'] );
        }
        if ( upsert_post( 'news_story', $slug, $args, $meta, $terms ) ) {
            $news_count++;
        }
    }
}

/* ---------- 4. Import research articles ---------- */

$article_count = 0;
foreach ( $articles as $a ) {
    $slug = $a['slug'];
    $date = date( 'Y-m-d', strtotime( $a['date'] ?? 'today' ) ) . ' 09:00:00';
    $args = array(
        'post_title'   => $a['title'],
        'post_content' => $a['body'],
        'post_excerpt' => $a['dek'] ?? '',
        'post_date'    => $date,
    );
    $meta = array(
        'article_dek'       => $a['dek'] ?? '',
        'article_kicker'    => $a['kicker'] ?? '',
        'article_read_time' => $a['read'] ?? '',
        'article_stats'     => $a['stats'] ?? array(),
        'seo_description'   => trunc( $a['dek'] ?? $a['body'], 155 ),
    );
    if ( upsert_post( 'research_article', $slug, $args, $meta ) ) {
        $article_count++;
    }
}

/* ---------- 5. Import tools ---------- */

$tool_count = 0;
foreach ( $tools as $t ) {
    $slug = $t['id'];
    $args = array(
        'post_title'   => $t['title'],
        'post_content' => '', // tool logic lives in the front end; the WP post is a description/profile
        'post_excerpt' => $t['dek'] ?? '',
    );
    $meta = array(
        'tool_slug'       => $t['id'],
        'tool_status'     => $t['status'] ?? '',
        'tool_who'        => $t['who'] ?? '',
        'tool_dek'        => $t['dek'] ?? '',
        'tool_art'        => $t['art'] ?? '',
        'seo_description' => trunc( $t['dek'] ?? $t['title'], 155 ),
    );
    if ( upsert_post( 'ai_tool', $slug, $args, $meta ) ) {
        $tool_count++;
    }
}

printf( "\nImport complete: news=%d articles=%d tools=%d\n", $news_count, $article_count, $tool_count );
