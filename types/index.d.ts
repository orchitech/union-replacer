// Generated type definitions for union-replacer 2.2.0
// File created by tsd-jsdoc and scripts/tsd-postprocess.js.
// Do not modify directly.

export = UnionReplacer;
export as namespace UnionReplacer;

/**
 * <p>Create a UnionReplacer instance performing the specified replaces.</p>
 * @example
 * replacer = new UnionReplacer([[/\$foo\b/, 'bar'], [/\\(.)/, '$1']]);
 * @example
 * // Simple URI encoder
 * replacer = new UnionReplacer([
 *   [/ /, '+'],
 *   [/[^\w.,-]/, (m) => `%${m.charCodeAt(0).toString(16)}`],
 * ]);
 * @example
 * replacer = new UnionReplacer([[/\$foo\b/, 'bar'], [/\\(.)/, '$1']], 'gi');
 * @param replaces - <p>Replaces to be performed
 * specified as an array of {@link UnionReplacer.ReplaceTuple} array tuples.
 * The order of elements in <code>replaces</code> is important: if any pattern is matched,
 * the corresponding amount of input is consumed and subsequent patterns
 * will not match on such part of the input.</p>
 * @param [flags = gm] - <p>Flags for replacement, defaults to 'gm'.</p>
 */
declare class UnionReplacer {
    constructor(replaces: UnionReplacer.ReplaceTuple[], flags?: string);
    readonly flags: string;
    /**
     * <p>Build the underlying combined regular expression. This method has no effect
     * since v2.0, as the builder-like functionality has been removed and underlying
     * data structures are prepared in the constructor.</p>
     */
    compile(): void;
    /**
     * <p>Perform search and replace with the combined patterns and use corresponding
     * replacements for the particularly matched patterns.</p>
     * @example
     * // Escape the rest of the text after a first line handled separately
     * const rest = replacer.replace(text, {}, undefined, firstLineEnd);
     * @param subject - <p>Input to search and process.</p>
     * @param [userCtx = {}] - <p>User-provided context to be passed as <code>this</code>
     * when calling replacement functions and as a parameter of the builder calls.</p>
     * @param [builder] - <p>Leave out or pass <code>undefined</code> to get a string.</p>
     * @param [fromIndex] - <p>Index in <code>subject</code> to start at, see
     * {@link UnionReplacer#replace(2)}.</p>
     * @returns <p>New string with the matches replaced. Or any type when a
     * custom builder is provided.</p>
     */
    replace(subject: string, userCtx?: any, builder?: undefined, fromIndex?: number): string;
    /**
     * <p>Perform search and replace with the combined patterns and use corresponding
     * replacements for the particularly matched patterns. Pass the resulting chunks
     * to an user-provided {@link UnionReplacer.ReplacementBuilder} instead of
     * concatenating them into one string.</p>
     * @example
     * replacer.replace('foo');
     * @param subject - <p>Input to search and process.</p>
     * @param userCtx - <p>User-provided context to be passed as <code>this</code> when
     * calling replacement functions and as a parameter of the builder calls.</p>
     * @param builder - <p>Collects and builds
     * the result from unmatched subject slices and replaced matches. A custom
     * builder allows for creating arbitrary structures based on matching or
     * streaming these chunks without building any output.</p>
     * @param [fromIndex] - <p>Index in <code>subject</code> to start at. Only the part
     * from there on is searched and passed to the builder, so the result leaves
     * out the part before it. The patterns still see that part: <code>^</code>, <code>\b</code> and
     * lookbehind work across <code>fromIndex</code>. Positions in the matching context,
     * <code>$`</code> and <code>$'</code> in replacement strings, and the <code>offset</code> and <code>string</code>
     * arguments of replacement functions refer to the whole subject. With the
     * <code>y</code> flag, the first match has to start right at <code>fromIndex</code>. Clamped to
     * <code>0..subject.length</code> like the position in {@link String#indexOf}. With the
     * <code>u</code> or <code>v</code> flag, an index inside a surrogate pair is moved back to the
     * start of the pair, as for <code>lastIndex</code> in {@link RegExp#exec}. Left out,
     * the whole subject is processed.</p>
     * @returns <p>Result built by the builder.</p>
     */
    replace<T>(subject: string, userCtx: any, builder: UnionReplacer.ReplacementBuilder<T>, fromIndex?: number): T;
}

declare namespace UnionReplacer {
    /**
     * <p>Encapsulation of matcher variables.</p>
     */
    interface MatchingContext {
        /**
         * <p>The {@link UnionReplacer} instance being used.</p>
         */
        replacer: UnionReplacer;
        /**
         * <p>Position of the last match in the input, the same as <code>match.index</code>.
         * -1 when there is no match, that is when <code>match</code> is null. Checking it is
         * cheaper than checking <code>match</code>, which is built on access.</p>
         */
        index: number;
        /**
         * <p>The whole input being processed, the same as <code>match.input</code>.</p>
         */
        input: string;
        /**
         * <p>Named capture groups, the same as <code>match.groups</code>. Like there, the object
         * holds the names from all the replace patterns, those of the other patterns
         * being undefined. Undefined when no pattern has named groups or when there
         * is no match.</p>
         */
        groups: {
            [key: string]: string | undefined;
        } | undefined;
        /**
         * <p>Last match, as returned by {@link RegExp#exec}, with the captures of the
         * matched replace pattern only. It is built on first access and stays the
         * same object until the next match. Reading
         * {@link UnionReplacer.MatchingContext#capture|capture()} and the other
         * properties instead avoids building it.</p>
         */
        match: RegExpExecArray | null;
        /**
         * <p>Number of captures of the matched replace pattern, including the whole
         * match, the same as <code>match.length</code>. Zero when there is no match.</p>
         */
        captureCount: number;
        /**
         * <p>Capture of the matched replace pattern, the same as <code>match[n]</code>.</p>
         * @param n - <p>Capture number within the replace pattern, 0 for the
         * whole match.</p>
         * @returns <p>The captured text, or <code>undefined</code> when the group
         * did not participate in the match, does not exist, or there is no match.</p>
         */
        capture(n: number): string | undefined;
        /**
         * <p>Advance matching position <code>n</code> characters after the match end position.</p>
         * @param n - <p>Number of characters to skip. Zero and negative values
         * are valid, but introduce risk of infinite processing. It is then user
         * responsibility to prevent it.</p>
         */
        skip(n: number): void;
        /**
         * <p>Set matching position to <code>n</code> characters from match start.</p>
         * @param n - <p>Number of characters jump. Values less than or equal
         * to match length are valid, but introduce risk of infinite processing.
         * It is then user responsibility to prevent it.</p>
         */
        jump(n: number): void;
        /**
         * <p>Reset matching position according to standard regexp match position advancing.</p>
         */
        reset(): void;
        /**
         * <p>Determine whether the current match is at the input start.</p>
         * @returns <p><code>true</code> if current match is at input start, <code>false</code>
         * otherwise, including when there is no match.</p>
         */
        atStart(): boolean;
        /**
         * <p>Determine whether the current match is at the input end.</p>
         * @returns <p><code>true</code> if current match is at input end, <code>false</code>
         * otherwise, including when there is no match.</p>
         */
        atEnd(): boolean;
    }
    /**
     * <p>Replacement callback function, as <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_function_as_a_parameter">defined for <code>String.prototype.replace</code></a>.</p>
     */
    type StringReplaceCb = (substring: string, ...args: any[]) => string;
    /**
     * <p>Extended replacement callback function that provides more options during processing.</p>
     */
    type ExtendedReplaceCb = (ctx: UnionReplacer.MatchingContext) => string;
    /**
     * <p>Particular replace with ECMAScript string replacement.</p>
     * @property 0 - <p>Particular regexp to match.</p>
     * @property 1 - <p>Replacement string, as <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_string_as_a_parameter">defined for <code>String.prototype.replace</code></a>.</p>
     */
    type ReplaceWithString = [RegExp, string];
    /**
     * <p>Particular replace with ECMAScript callback replacement.</p>
     * @property 0 - <p>Particular regexp to match.</p>
     * @property 1 - <p>Replacement callback, as <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_function_as_a_parameter">defined for <code>String.prototype.replace</code></a>.</p>
     */
    type ReplaceWithCb = [RegExp, UnionReplacer.StringReplaceCb];
    /**
     * <p>Particular replace with extended callback replacement (UnionReplacer specific).</p>
     * @property 0 - <p>Particular regexp to match.</p>
     * @property 1 - <p>Replacement callback accepting
     * {@link UnionReplacer.MatchingContext}.</p>
     * @property 2 - <p>Flag <code>true</code> marking the callback as {@link UnionReplacer.ExtendedReplaceCb}.</p>
     */
    type ReplaceWithExtendedCb = [RegExp, UnionReplacer.ExtendedReplaceCb, true];
    /**
     * <p>Particular replace with explicitly set ECMAScript callback replacement.
     * Leads to the same behavior as {@link UnionReplacer.ReplaceWithCb}.</p>
     * @property 0 - <p>Particular regexp to match.</p>
     * @property 1 - <p>Replacement callback, as <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_function_as_a_parameter">defined for <code>String.prototype.replace</code></a>.</p>
     * @property 2 - <p>Flag <code>false</code> marking the callback as {@link UnionReplacer.StringReplaceCb}.</p>
     */
    type ReplaceWithUnextendedCb = [RegExp, UnionReplacer.StringReplaceCb, false];
    /**
     * <p>Particular replace definition similiar to {@link String#replace} arguments specified
     * as an array (tuple) with the following items:</p>
     * <ol>
     * <li>RegExp to match. The flags are ignored.</li>
     * <li>Replacement string or function to be applied if the pattern matches.
     * Replacement strings:
     * <ul>
     * <li>Syntax is the same as for {@link String#replace}:
     * {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_string_as_a_parameter|Specifying a string as a parameter}</li>
     * <li>ES2018 named capture groups follow the proposal syntax <code>$&lt;name&gt;</code>.
     * Replacement function is by default the {@link String#replace}-style callback:</li>
     * <li>The same as for {@link String#replace}:
     * {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#Specifying_a_function_as_a_parameter|Specifying a function as a parameter}</li>
     * <li>If ES2018 named capture groups are used, their values are passed
     * as the last argument just like in the standard JavaScript replacements:
     * <code>(match, p1, ..., pn, offset, string, namedCaptures) =&gt; { ... }</code>.
     * Unlike numbered captures that are narrowed for the particular match,
     * this extra <code>namedCaptures</code> parameter would contain keys for all the named
     * capture groups within the replacer and the values of &quot;foreign&quot; named captures
     * would be always <code>undefined</code>.
     * Replacement callback can also be specified as <code>extended</code>. Then only one
     * parameter is passed, an instance of {@link UnionReplacer.MatchingContext}.
     * This variant is more powerful.</li>
     * </ul>
     * </li>
     * <li>Optional <code>extended</code> flag - if true, the {@link UnionReplacer.MatchingContext}
     * will be passed to the replacement function instead of {@link String#replace}-ish
     * parameters.</li>
     * </ol>
     */
    type ReplaceTuple = UnionReplacer.ReplaceWithString | UnionReplacer.ReplaceWithCb | UnionReplacer.ReplaceWithExtendedCb | UnionReplacer.ReplaceWithUnextendedCb;
    /**
     * <p>Interface for processors of string chunks during replacement process.
     * UnionReplacer passes all the parameters of its methods, the optional ones
     * included.</p>
     */
    interface ReplacementBuilder<T> {
        /**
         * <p>Process unmatched slice of the input string.</p>
         * @example
         * builder.addSubjectSlice('example', 1, 2);
         * @param subject - <p>String to be processed.</p>
         * @param start - <p>Zero-based index at which to begin extraction.</p>
         * @param end - <p>Zero-based index before which to end extraction.
         * The character at this index will not be included.</p>
         * @param [ctx] - <p>Matching context. For a slice
         * followed by a match, it holds that match. For the rest of the input after
         * the last match, it holds no match and its <code>index</code> is -1. A replacer
         * without the <code>g</code> flag stops after its first match and still holds that
         * match there.</p>
         * @param [userCtx] - <p>User-provided context passed to
         * {@link UnionReplacer#replace(2)}.</p>
         */
        addSubjectSlice(subject: string, start: number, end: number, ctx?: UnionReplacer.MatchingContext, userCtx?: any): void;
        /**
         * <p>Process replaced match.</p>
         * @example
         * builder.addReplacedString('example');
         * @param string - <p>String to be processed.</p>
         * @param [ctx] - <p>Matching context holding the
         * replaced match.</p>
         * @param [userCtx] - <p>User-provided context passed to
         * {@link UnionReplacer#replace(2)}.</p>
         */
        addReplacedString(string: string, ctx?: UnionReplacer.MatchingContext, userCtx?: any): void;
        /**
         * <p>Build output to be returned by {@link UnionReplacer#replace(2)}.</p>
         * @example
         * const x = builder.build();
         * @returns <p>Output to be returned by {@link UnionReplacer#replace(2)}.</p>
         */
        build(): T;
    }
}
