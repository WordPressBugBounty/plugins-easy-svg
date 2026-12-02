<?php
// A panel tab left open across an update keeps running the old scripts; each answer names the build so the panel can ask for a reload.

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// The bundle's time (an update writes it anew) and the add-on's version, so updating either plugin changes the key.
function easy_svg_panel_build_key( string $bundle, string $pro_version ): string {
    // A long request (or a test) may have read the time before the update wrote the file.
    clearstatcache( true, $bundle );
    $time = is_readable( $bundle ) ? filemtime( $bundle ) : false;
    return false === $time ? '' : $time . '|' . $pro_version;
}

function easy_svg_panel_build_now(): string {
    return easy_svg_panel_build_key( dirname( __DIR__ ) . '/build/panel.js', function_exists( 'easy_svg_pro_version' ) ? (string) easy_svg_pro_version() : '' );
}

// Someone who may open the panel: signed in and holding one of its tabs' capabilities.
function easy_svg_panel_build_allowed(): bool {
    if ( ! function_exists( 'is_user_logged_in' ) || ! is_user_logged_in() || ! function_exists( 'current_user_can' ) ) {
        return false;
    }
    $caps = function_exists( 'easy_svg_panel_tab_capabilities' ) ? array_values( (array) easy_svg_panel_tab_capabilities() ) : array();
    foreach ( array_unique( array_merge( $caps, array( 'manage_options' ) ) ) as $cap ) {
        if ( current_user_can( (string) $cap ) ) {
            return true;
        }
    }
    return false;
}

function easy_svg_panel_build_header( $response, $server = null, $request = null, ?string $key = null ) {
    if ( ! is_object( $response ) || ! method_exists( $response, 'header' ) || ! is_object( $request ) || ! method_exists( $request, 'get_route' ) ) {
        return $response;
    }
    if ( 1 !== preg_match( '#^/easy-svg(-[a-z]+)?/#', (string) $request->get_route() ) ) {
        return $response;
    }
    // Only for someone who may open the panel and was let in: a guest, a subscriber or a refusal learns nothing.
    if ( ! easy_svg_panel_build_allowed() ) {
        return $response;
    }
    if ( method_exists( $response, 'get_status' ) && in_array( (int) $response->get_status(), array( 401, 403 ), true ) ) {
        return $response;
    }
    $key = $key ?? easy_svg_panel_build_now();
    if ( '' !== $key ) {
        $response->header( 'X-Easy-Svg-Build', $key );
    }
    return $response;
}
add_filter( 'rest_post_dispatch', 'easy_svg_panel_build_header', 10, 3 );
