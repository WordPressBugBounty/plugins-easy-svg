<?php
// Every SVG is parsed here. Callers only ask whether it parsed, so libxml's error messages are dropped, not collected.

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// PHP's DOM extension can be missing, and this file loads on every request; uploads are then refused, the site stays up.
if ( class_exists( 'DOMDocument' ) ) {
    class Easy_Svg_Document extends DOMDocument {
        public function loadXML( string $source, int $options = 0 ): bool {
            $internal = libxml_use_internal_errors( false );
            // A bad xml:id is reported past both flags, and with collecting off that is a PHP warning.
            set_error_handler( static fn() => true, E_WARNING | E_NOTICE ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_set_error_handler -- for this one parse, restored below.
            try {
                return (bool) parent::loadXML( $source, $options | LIBXML_NOERROR | LIBXML_NOWARNING );
            } finally {
                restore_error_handler();
                libxml_clear_errors();
                libxml_use_internal_errors( $internal );
            }
        }
    }
}

// The first autoloader wins, so another plugin's older copy can answer; prepareForParsing() exists from 1.1.1.
function easy_svg_sanitizer_is_current( $class = '\\enshrined\\svgSanitize\\Sanitizer' ) {
    return class_exists( $class ) && method_exists( $class, 'prepareForParsing' );
}

if ( class_exists( 'Easy_Svg_Document' ) && easy_svg_sanitizer_is_current() ) {
    class Easy_Svg_Sanitizer extends \enshrined\svgSanitize\Sanitizer {

        // Takes over what a site snippet set on a plain instance; a clone would keep the plain class.
        public static function from( $plain ) {
            $copy = new self();
            foreach ( get_object_vars( $plain ) as $name => $value ) {
                $copy->$name = $value;
            }
            return $copy;
        }

        protected function resetInternal() {
            parent::resetInternal();
            $quiet = new Easy_Svg_Document();
            foreach ( array( 'preserveWhiteSpace', 'strictErrorChecking', 'formatOutput' ) as $setting ) {
                $quiet->$setting = $this->xmlDocument->$setting;
            }
            $this->xmlDocument = $quiet;
        }

        protected function prepareForParsing( $dirty ) {
            $dirty = parent::prepareForParsing( $dirty );
            if ( ! is_string( $dirty ) ) {
                return $dirty;
            }
            // Read the library's way, so UTF-16 is judged as the parser will see it.
            $read = is_callable( array( $this, 'readMarkupBeforeParsing' ) ) ? $this->readMarkupBeforeParsing( $dirty ) : null;
            if ( easy_svg_has_broken_comment( $read['text'] ?? $dirty ) ) {
                $this->xmlIssues[] = array( 'message' => 'Malformed comment', 'line' => 0 );
                return false;
            }
            return $dirty;
        }

        protected function sanitizeDocument( $dirty ) {
            $clean = parent::sanitizeDocument( $dirty );
            if ( false === $clean && array() === $this->xmlIssues ) {
                $this->xmlIssues[] = array( 'message' => 'Document is not well-formed', 'line' => 0 );
            }
            return $clean;
        }
    }
}

// XML allows no "--" inside a comment, so libxml refuses these files too; answered here before it parses them.
function easy_svg_has_broken_comment( $markup ) {
    $at = 0;
    while ( false !== ( $at = strpos( $markup, '<', $at ) ) ) {
        if ( 0 === substr_compare( $markup, '<!--', $at, 4 ) ) {
            $end = strpos( $markup, '--', $at + 4 );
            if ( false === $end || '>' !== substr( $markup, $end + 2, 1 ) ) {
                return true;
            }
            $at = $end + 3;
            continue;
        }
        // Neither of these holds comments; one left open is for the parser to refuse.
        $close = 0 === substr_compare( $markup, '<![CDATA[', $at, 9 ) ? ']]>' : ( 0 === substr_compare( $markup, '<?', $at, 2 ) ? '?>' : '' );
        $at    = '' === $close ? $at + 1 : strpos( $markup, $close, $at );
        if ( false === $at ) {
            return false;
        }
    }
    return false;
}
