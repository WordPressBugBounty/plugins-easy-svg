<?php
// One option that everything reads, so the gate cannot drift from the panel's Settings tab.

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const EASY_SVG_SETTINGS_OPTION = 'easy_svg_settings';

// SVG uploads are always on and have no switch, so a stored false from before is ignored; icons are the one opt-in.
function easy_svg_settings_defaults(): array {
	return array(
		'svg_upload' => true,
		'icons'      => false,
	);
}

// Never memoise: get_option() is cached already, and a static would miss a change mid-request.
function easy_svg_settings(): array {
	return array_merge( easy_svg_settings_saved(), easy_svg_settings_forced() );
}

// Writes start from this, so a configuration's fixed value is never stored.
function easy_svg_settings_saved(): array {
	$stored = get_option( EASY_SVG_SETTINGS_OPTION, array() );
	return easy_svg_sanitize_settings( is_array( $stored ) ? $stored : array() );
}

// A site configuration may fix a switch; only a real boolean for a switch counts.
/** @return array<string,bool> */
function easy_svg_settings_forced(): array {
	$forced = apply_filters( 'easy_svg_settings_forced', array() );
	$out    = array();
	foreach ( is_array( $forced ) ? $forced : array() as $key => $value ) {
		if ( 'icons' === $key && is_bool( $value ) ) {
			$out[ $key ] = $value;
		}
	}
	return $out;
}

function easy_svg_settings_locked(): array {
	return array_keys( easy_svg_settings_forced() );
}

function easy_svg_feature_enabled( string $key ): bool {
	$settings = easy_svg_settings();
	return ! empty( $settings[ $key ] );
}

// Edited only through the panel's REST route, so there is no register_setting() here.

// A missing key keeps its default; unknown keys, a legacy max_mb among them, are dropped.
/** @param mixed $input */
function easy_svg_sanitize_settings( $input ): array {
	$input    = is_array( $input ) ? $input : array();
	$defaults = easy_svg_settings_defaults();

	return array(
		'svg_upload' => true,
		// Read as a flag, not cast: the REST body is passed in raw, and (bool) "false" is true.
		'icons'      => array_key_exists( 'icons', $input ) ? filter_var( $input['icons'], FILTER_VALIDATE_BOOLEAN ) : $defaults['icons'],
	);
}

// Uploads are always on, so a 4.x site needs no seed: a missing option already reads as uploads on, icons off.
const EASY_SVG_SCHEMA_OPTION  = 'easy_svg_schema';
const EASY_SVG_SCHEMA_VERSION = '5.0';

function easy_svg_run_migration(): void {
	if ( EASY_SVG_SCHEMA_VERSION === get_option( EASY_SVG_SCHEMA_OPTION ) ) {
		return;
	}
	update_option( EASY_SVG_SCHEMA_OPTION, EASY_SVG_SCHEMA_VERSION );
}

add_action( 'admin_init', 'easy_svg_run_migration' );
