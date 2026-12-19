import { SPLIT_DELIMITER } from '../../constants/common';
import {
    DIFF_BETWEEN_BOOKMAKERS_MESSAGE,
    LAST_POLLED_TOO_OLD,
    NO_MATCHING_BOOKMAKERS_MESSAGE,
    NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES,
} from '../../constants/errors';
import { VENDOR_ODDS_PAPI, VENDOR_OPTIC_ODDS } from '../../constants/oddsVendors';
import { LiveMarketType } from '../../enums/sports';
import { BookmakerWithVendor, LastPolledCheckConfig } from '../../types/bookmakers';
import { OddsWithLeagueInfo } from '../../types/odds';
import { LeagueConfigInfo } from '../../types/sports';
import {
    __test__,
    checkOdds,
    getBookmakersForLeague,
    getBookmakersForTypeId,
    getLastPolledInvalidBookmakers,
} from '../../utils/bookmakers';
import { processMarket } from '../../utils/markets';
import { mapOpticOddsApiFixtureOdds } from '../../utils/opticOdds';
import { ODDS_THRESHOLD_ANCHORS } from '../mock/MockAnchors';
import { LeagueMocks } from '../mock/MockLeagueMap';
import {
    MockOddsChildMarketsDifferentBookmakers,
    MockOnlyMoneyline,
    MockOnlyMoneylineWithDifferentSportsbook,
} from '../mock/MockOpticSoccer';
import { mockSoccer } from '../mock/MockSoccerRedis';
import {
    MockPlayerPropsWithLowPoints,
    MockPlayerPropsWithNegativeOnePointDiff,
    MockPlayerPropsWithNoMatchingLine,
    MockPlayerPropsWithOnePointDiff,
    MockPlayerPropsWithTwoPointDiff,
} from '../mock/OpticOddsMock/MockNBAPlayerPropsAdjustment';
import { MockRedisNbaPlayerPropsAdjustment } from '../mock/OpticOddsMock/MockRedisNbaPlayerPropsAdjustment';
import {
    getLastPolledDataForBookmakers,
    getPlayersMap,
    MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
    MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
} from '../utils/helper';

const lastPolledData = getLastPolledDataForBookmakers();
const playersMap = getPlayersMap();

describe('Bookmakers', () => {
    it('Should return zero odds for moneyline when one of the bookmakers has no odds', () => {
        const freshMockSoccer = JSON.parse(JSON.stringify(mockSoccer));
        const freshMockOpticSoccer = JSON.parse(JSON.stringify(MockOnlyMoneyline));
        const market = processMarket({
            market: freshMockSoccer,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOpticSoccer])[0],
            liveOddsProviders: ['draftkings', 'bovada'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.leagueInfoEnabledSpeadAndTotals,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        const hasOdds = market.odds.some((odd: any) => odd.normalizedImplied !== 0);

        expect(hasOdds).toBe(false);
    });

    it('Should return zero odds for moneyline when there is quote diff between bookmakers', () => {
        const freshMockSoccer = JSON.parse(JSON.stringify(mockSoccer));
        const freshMockOpticSoccer = JSON.parse(JSON.stringify(MockOnlyMoneylineWithDifferentSportsbook));
        const market = processMarket({
            market: freshMockSoccer,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOpticSoccer])[0],
            liveOddsProviders: ['draftkings', 'bovada'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.leagueInfoOnlyParent,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        const hasZeroOdds = market.odds.some((odd: any) => odd.normalizedImplied !== 0);

        expect(hasZeroOdds).toBe(true);
    });

    it('Should return zero odds for moneyline as no matching bookmaker was provided', () => {
        const freshMockSoccer = JSON.parse(JSON.stringify(mockSoccer));
        const freshMockOpticSoccer = JSON.parse(JSON.stringify(MockOnlyMoneyline));
        const market = processMarket({
            market: freshMockSoccer,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOpticSoccer])[0],
            liveOddsProviders: ['bovada', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.leagueInfoEnabledSpeadAndTotals,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        const hasOdds = market.odds.some((odd: any) => odd.normalizedImplied !== 0);

        expect(hasOdds).toBe(false);
    });

    it('Should return odds that have both bookmakers', () => {
        const freshMockSoccer = JSON.parse(JSON.stringify(mockSoccer));
        const freshMockOpticSoccer = JSON.parse(JSON.stringify(MockOddsChildMarketsDifferentBookmakers));
        const market = processMarket({
            market: freshMockSoccer,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOpticSoccer])[0],
            liveOddsProviders: ['bovada', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.leagueInfoEnabledSpeadAndTotals,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        expect(market.childMarkets.length).toBe(2);
    });

    it('Should return all odds from draftkings', () => {
        const freshMockSoccer = JSON.parse(JSON.stringify(mockSoccer));
        const freshMockOpticSoccer = JSON.parse(JSON.stringify(MockOddsChildMarketsDifferentBookmakers));
        const market = processMarket({
            market: freshMockSoccer,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOpticSoccer])[0],
            liveOddsProviders: ['bovada', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.leaguInfoDifferentPrimaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        expect(market.childMarkets.length).toBe(3);
    });
});

describe('Bookmakers', () => {
    it('Should export test only functions', () => {
        const OUR_ODDS = 1.943;
        const OTHER_ODDS = 1.847;

        const THRESHOLDS = [
            { our: 1.02, otherMin: 1.01 },
            { our: 1.05, otherMin: 1.04 },
            { our: 1.1, otherMin: 1.09 },
            { our: 1.2, otherMin: 1.19 },
            { our: 1.3, otherMin: 1.29 },
            { our: 1.4, otherMin: 1.39 },
            { our: 1.5, otherMin: 1.48 },
            { our: 2.0, otherMin: 1.95 },
            { our: 2.5, otherMin: 2.25 },
            { our: 3.0, otherMin: 2.5 },
            { our: 4.0, otherMin: 3.5 },
            { our: 8.0, otherMin: 6.5 },
            { our: 10.0, otherMin: 8.0 },
            { our: 100.0, otherMin: 70.0 },
        ];

        expect(__test__.shouldBlockOdds(OUR_ODDS, OTHER_ODDS, THRESHOLDS)).toBe(true);
    });
});

describe('Bookmakers - Player Props Point Adjustment', () => {
    it('Should find matching line when secondary bookmaker has 1 point higher', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithOnePointDiff));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssistWithSecondaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Should have child markets for player props
        expect(market.childMarkets.length).toBeGreaterThan(0);
        // Check that the player props were matched despite the 1 point difference
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId == 54321);
        expect(playerPropsMarket).toBeDefined();
        expect(playerPropsMarket.playerProps.playerName).toContain('James Harden');
    });

    it('Should find matching line when secondary bookmaker has 1 point lower', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithNegativeOnePointDiff));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssistWithSecondaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Should have child markets for player props
        expect(market.childMarkets.length).toBeGreaterThan(0);

        // Check that the player props were matched despite the -1 point difference
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId === 77889);
        expect(playerPropsMarket).toBeDefined();
        expect(playerPropsMarket.playerProps.playerName).toContain('LeBron James');
    });

    it('Should find matching line when secondary bookmaker has 2 points higher', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithTwoPointDiff));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssistWithSecondaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Should have child markets for player props
        expect(market.childMarkets.length).toBeGreaterThan(0);

        // Check that the player props were matched despite the 2 point difference
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId === 99001);
        expect(playerPropsMarket).toBeDefined();
        expect(playerPropsMarket.playerProps.playerName).toContain('Stephen Curry');
    });

    it('Should NOT find matching line when difference is too large (beyond step range)', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithNoMatchingLine));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssistWithSecondaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Check that the player props were NOT matched (5 point difference is too large for 25.5 points)
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId === 44556);
        expect(playerPropsMarket).toBeUndefined();
    });

    it('Should find matching line with low point values using appropriate step calculation', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithLowPoints));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet', 'draftkings'],
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssistWithSecondaryBookmaker,
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Should have child markets for player props
        expect(market.childMarkets.length).toBeGreaterThan(0);

        // Check that the player props were matched with low points (10.5 vs 11.5)
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId === 11223);
        expect(playerPropsMarket).toBeDefined();
        expect(playerPropsMarket.playerProps.playerName).toContain('Anthony Davis');
    });

    it('Should work correctly with only primary bookmaker (no adjustment needed)', () => {
        const freshMockRedis = JSON.parse(JSON.stringify(MockRedisNbaPlayerPropsAdjustment));
        const freshMockOptic = JSON.parse(JSON.stringify(MockPlayerPropsWithOnePointDiff));

        const market = processMarket({
            market: freshMockRedis,
            apiResponseWithOdds: mapOpticOddsApiFixtureOdds([freshMockOptic])[0],
            liveOddsProviders: ['superbet'], // Only primary bookmaker
            anchors: ODDS_THRESHOLD_ANCHORS,
            leagueMap: LeagueMocks.PlayerAssist, // Config without secondary bookmaker
            lastPolledData,
            maxAllowedProviderDataStaleDelay: MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
            playersMap,
            maxPercentageDiffForLines: MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
        });

        // Should still have child markets for player props
        expect(market.childMarkets.length).toBeGreaterThan(0);

        // Check that the player props were included (no adjustment logic needed)
        const playerPropsMarket = market.childMarkets.find((child: any) => child.playerProps?.playerId === 54321);
        expect(playerPropsMarket).toBeDefined();
    });

    describe('ErrorsMap Tests', () => {
        const mockLeagueInfos: LeagueConfigInfo[] = [
            {
                sportId: '4',
                enabled: 'true',
                marketName: 'Moneyline',
                typeId: '1001',
                type: LiveMarketType.MONEYLINE,
                maxOdds: '0.25',
                minOdds: '0.75',
                primaryBookmaker: 'draftkings',
                secondaryBookmaker: 'bovada',
            },
            {
                sportId: '4',
                enabled: 'true',
                marketName: 'Spread',
                typeId: '1002',
                type: LiveMarketType.SPREAD,
                maxOdds: '0.25',
                minOdds: '0.75',
                primaryBookmaker: 'draftkings',
                secondaryBookmaker: 'bovada',
                percentageDiffForLines: '10',
            },
            {
                sportId: '4',
                enabled: 'true',
                marketName: 'Total',
                typeId: '1003',
                type: LiveMarketType.TOTAL,
                maxOdds: '0.25',
                minOdds: '0.75',
                primaryBookmaker: 'draftkings',
                secondaryBookmaker: 'bovada',
                percentageDiffForLines: '10',
            },
        ];

        const createMockOddsData = (
            typeId: number,
            marketName: string,
            primaryPrice: number,
            secondaryPrice?: number,
            points = '0',
            selection = 'over',
            selectionLine = '0'
        ): { [key: string]: OddsWithLeagueInfo } => {
            const baseMockOdd: Partial<OddsWithLeagueInfo> = {
                id: '123',
                sportsBookName: 'draftkings',
                name: 'Test Market',
                timestamp: Date.now(),
                points: parseFloat(points),
                isLive: true,
                marketName: marketName,
                playerId: '',
                selection: selection,
                selectionLine: selectionLine,
                typeId: typeId.toString(),
                price: primaryPrice,
                isMain: true,
                sportId: '4',
                enabled: 'true',
                type: LiveMarketType.MONEYLINE,
                maxOdds: '0.25',
                minOdds: '0.75',
            };

            const odds: { [key: string]: OddsWithLeagueInfo } = {
                [`draftkings${SPLIT_DELIMITER}${marketName.toLowerCase()}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`]:
                    baseMockOdd as OddsWithLeagueInfo,
            };

            if (secondaryPrice !== undefined) {
                const secondaryMockOdd = {
                    ...baseMockOdd,
                    sportsBookName: 'bovada',
                    price: secondaryPrice,
                } as OddsWithLeagueInfo;

                odds[
                    `bovada${SPLIT_DELIMITER}${marketName.toLowerCase()}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`
                ] = secondaryMockOdd;
            }

            return odds;
        };

        const createOldLastPolledData = () => {
            const oldTimestamp = Math.floor((Date.now() - MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST - 10000) / 1000); // Convert to seconds and make it older than allowed
            return [
                { sportsbook: 'draftkings', timestamp: oldTimestamp },
                { sportsbook: 'bovada', timestamp: oldTimestamp },
            ];
        };

        it('Should add LAST_POLLED_TOO_OLD error when last polled data is stale', () => {
            const odds = createMockOddsData(1001, 'Moneyline', 1.85, 1.9);
            const oldLastPolledData = createOldLastPolledData();

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                oldLastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1001)).toBe(true);
            expect(result.errorsMap.get(1001)).toBe(LAST_POLLED_TOO_OLD);
            expect(result.odds.length).toBe(0);
        });

        it('Should not add LAST_POLLED_TOO_OLD error for stale last polled data when the check is disabled', () => {
            const odds = createMockOddsData(1001, 'Moneyline', 1.85, 1.9);

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                createOldLastPolledData(),
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK,
                { disabled: true }
            );

            expect(result.errorsMap.has(1001)).toBe(false);
            expect(result.odds.length).toBe(1);
        });

        describe('getLastPolledInvalidBookmakers lastPolledCheck', () => {
            const nowSeconds = Math.floor(Date.now() / 1000);
            const staleSeconds = Math.floor((Date.now() - MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST - 10000) / 1000);
            const bookmakers: BookmakerWithVendor[] = [
                { name: 'draftkings', vendor: VENDOR_OPTIC_ODDS },
                { name: 'bovada', vendor: VENDOR_OPTIC_ODDS },
                { name: 'pinnacle', vendor: VENDOR_ODDS_PAPI },
            ];
            // primary fresh, secondary stale, tertiary (oddspapi) missing altogether
            const lastPolled = [
                { sportsbook: 'draftkings', timestamp: nowSeconds },
                { sportsbook: 'bovada', timestamp: staleSeconds },
            ];
            const invalidFor = (lastPolledCheck?: LastPolledCheckConfig, data = lastPolled, checked = bookmakers) =>
                getLastPolledInvalidBookmakers(
                    data,
                    MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                    checked,
                    lastPolledCheck
                );

            it('checks every bookmaker when no config is given', () => {
                expect(invalidFor()).toEqual(['bovada', 'pinnacle']);
                expect(invalidFor({})).toEqual(['bovada', 'pinnacle']);
            });

            it('checks nothing when disabled', () => {
                expect(invalidFor({ disabled: true })).toEqual([]);
            });

            it('checks only the primary bookmaker when primaryOnly is set', () => {
                expect(invalidFor({ primaryOnly: true })).toEqual([]);
                expect(
                    invalidFor({ primaryOnly: true }, [{ sportsbook: 'draftkings', timestamp: staleSeconds }])
                ).toEqual(['draftkings']);
            });

            it('skips bookmakers of disabled vendors (case-insensitive)', () => {
                expect(invalidFor({ disabledVendors: ['OddsPapi'] })).toEqual(['bovada']);
                expect(invalidFor({ disabledVendors: [VENDOR_OPTIC_ODDS] })).toEqual(['pinnacle']);
                expect(invalidFor({ disabledVendors: [VENDOR_OPTIC_ODDS, VENDOR_ODDS_PAPI] })).toEqual([]);
            });

            it('checks customDelayBookmakers against customDelay and the rest against the general limit', () => {
                const customDelay = MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST + 60000;
                const check = { customDelayBookmakers: [' Bovada '], customDelay };
                const at = (sportsbook: string, ageMs: number) => [
                    { sportsbook, timestamp: Math.floor((Date.now() - ageMs) / 1000) },
                ];
                const bovada = [bookmakers[1]];

                expect(invalidFor(check, lastPolled, bovada)).toEqual([]);
                expect(invalidFor(check, at('bovada', customDelay + 5000), bovada)).toEqual(['bovada']);
                expect(invalidFor(check, [], bovada)).toEqual(['bovada']);
                expect(invalidFor(check, at('draftkings', customDelay - 5000), [bookmakers[0]])).toEqual([
                    'draftkings',
                ]);
                // both options are needed, otherwise the general limit applies
                expect(invalidFor({ customDelayBookmakers: ['bovada'] }, lastPolled, bovada)).toEqual(['bovada']);
                expect(invalidFor({ customDelay }, lastPolled, bovada)).toEqual(['bovada']);
            });

            it('does not apply customDelay to the same bookmaker from OddsPapi', () => {
                const check = { customDelayBookmakers: ['pinnacle'], customDelay: 10 * 60 * 1000 };
                const stale = [{ sportsbook: 'pinnacle', timestamp: staleSeconds, vendor: VENDOR_ODDS_PAPI }];
                expect(invalidFor(check, stale, [bookmakers[2]])).toEqual(['pinnacle']);
            });

            it('combines primaryOnly with disabledVendors', () => {
                const stalePrimary = [{ sportsbook: 'draftkings', timestamp: staleSeconds }];
                expect(invalidFor({ primaryOnly: true, disabledVendors: [VENDOR_OPTIC_ODDS] }, stalePrimary)).toEqual(
                    []
                );
            });
        });

        describe('single-bookmaker markets (no secondary configured)', () => {
            const singleBookmakerInfo: LeagueConfigInfo[] = [
                {
                    sportId: '4',
                    enabled: 'true',
                    marketName: 'Player Games Won',
                    typeId: '10017',
                    type: LiveMarketType.TOTAL,
                    maxOdds: '0.95',
                    minOdds: '0.05',
                    primaryBookmaker: 'draftkings oddspapi',
                },
            ];
            const freshPolled = [{ sportsbook: 'draftkings', timestamp: Date.now(), vendor: 'oddspapi' }];
            const line = (sportsBookName: string, vendor: string | undefined) =>
                ({
                    sportsBookName,
                    marketName: 'player games won',
                    selection: 'Fajing Sun',
                    selectionLine: 'over',
                    points: 11.5,
                    price: 1.769,
                    isMain: false,
                    playerId: 0,
                    vendor,
                    // filterOdds spreads the matched leagueInfo row (incl. typeId) onto every odd it keeps - built
                    // by hand here (bypassing filterOdds) so it must be included the same way.
                    typeId: 10017,
                }) as any;

            it('accepts the configured bookmaker+vendor with no cross-check needed', () => {
                const odds = {
                    [`draftkings oddspapi${SPLIT_DELIMITER}player games won${SPLIT_DELIMITER}11.5${SPLIT_DELIMITER}Fajing Sun${SPLIT_DELIMITER}over`]:
                        line('draftkings', 'oddspapi'),
                };
                const result = checkOdds(
                    odds,
                    singleBookmakerInfo,
                    ['draftkings'],
                    freshPolled,
                    MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                    ODDS_THRESHOLD_ANCHORS,
                    MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
                );
                expect(result.errorsMap.has(10017)).toBe(false);
                expect(result.odds).toHaveLength(1);
            });

            it('records NO_MATCHING_BOOKMAKERS_MESSAGE (not a silent empty errorsMap) when the only key present is for a different vendor than configured', () => {
                // same bookmaker NAME, but no "oddspapi" tag - e.g. the raw OpticOdds feed's own line for a
                // bookmaker actually routed to OddsPapi for this market
                const odds = {
                    [`draftkings${SPLIT_DELIMITER}player games won${SPLIT_DELIMITER}11.5${SPLIT_DELIMITER}Fajing Sun${SPLIT_DELIMITER}over`]:
                        line('draftkings', undefined),
                };
                const result = checkOdds(
                    odds,
                    singleBookmakerInfo,
                    ['draftkings'],
                    freshPolled,
                    MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                    ODDS_THRESHOLD_ANCHORS,
                    MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
                );
                expect(result.errorsMap.get(10017)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE);
                expect(result.odds).toHaveLength(0);
            });
        });

        it('Should add DIFF_BETWEEN_BOOKMAKERS_MESSAGE error when odds difference exceeds anchor threshold', () => {
            const odds = createMockOddsData(1001, 'Moneyline', 5.0, 1.5); // Large difference that should trigger shouldBlockOdds

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1001)).toBe(true);
            expect(result.errorsMap.get(1001)).toBe(DIFF_BETWEEN_BOOKMAKERS_MESSAGE);
            expect(result.odds.length).toBe(0);
        });

        it('Should add NO_MATCHING_BOOKMAKERS_MESSAGE error when secondary bookmaker not found for non-spread/total markets', () => {
            // Only provide primary bookmaker odds
            const odds = createMockOddsData(1001, 'Moneyline', 1.85);

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1001)).toBe(true);
            expect(result.errorsMap.get(1001)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE);
            expect(result.odds.length).toBe(0);
        });

        it('Should add NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES error when no alt lines found for spread markets', () => {
            // Provide spread odds but only for draftkings with specific points, no matching bovada line
            const odds = createMockOddsData(1002, 'Spread', 1.85, undefined, '2.5', 'over', '0');

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1002)).toBe(true);
            expect(result.errorsMap.get(1002)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES);
            expect(result.odds.length).toBe(0);
        });

        it('Should add NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES error when no alt lines found for total markets', () => {
            // Provide total odds but only for draftkings with specific points, no matching bovada line
            const odds = createMockOddsData(1003, 'Total', 1.9, undefined, '45.5', 'over', '0');

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1003)).toBe(true);
            expect(result.errorsMap.get(1003)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES);
            expect(result.odds.length).toBe(0);
        });

        it('Should not add errors when odds are valid and within thresholds', () => {
            const odds = createMockOddsData(1001, 'Moneyline', 1.85, 1.9); // Close odds that should pass validation

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1001)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });

        it('Should not overwrite existing error messages for same typeId', () => {
            // Create odds data that will trigger multiple errors for same typeId
            const baseMockOdd: OddsWithLeagueInfo = {
                id: '123',
                sportsBookName: 'draftkings',
                name: 'Test Market',
                timestamp: Date.now(),
                points: 0,
                isLive: true,
                marketName: 'Moneyline',
                playerId: '',
                selection: 'over',
                selectionLine: '0',
                typeId: '1001',
                price: 1.85,
                isMain: true,
                sportId: '4',
                enabled: 'true',
                type: LiveMarketType.MONEYLINE,
                maxOdds: '0.25',
                minOdds: '0.75',
            };

            const odds: { [key: string]: OddsWithLeagueInfo } = {
                'draftkings~~moneyline~~0~~over~~0': baseMockOdd,
                'draftkings~~moneyline~~1~~away~~0': {
                    ...baseMockOdd,
                    price: 2.0,
                    selection: 'away',
                    selectionLine: '0',
                },
            };

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            // Should only have one error message for the typeId (the first one encountered)
            expect(result.errorsMap.has(1001)).toBe(true);
            expect(result.errorsMap.get(1001)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE);
            expect(result.errorsMap.size).toBe(1);
        });

        it('Should handle successful spread line matching with adjusted points', () => {
            // Create spread odds with primary at 2.5 and secondary at 3.0 (within adjustment range)
            const baseMockOdd: OddsWithLeagueInfo = {
                id: '123',
                sportsBookName: 'draftkings',
                name: 'Test Market',
                timestamp: Date.now(),
                points: 2.5,
                isLive: true,
                marketName: 'Spread',
                playerId: '',
                selection: 'over',
                selectionLine: '0',
                typeId: '1002',
                price: 1.85,
                isMain: true,
                sportId: '4',
                enabled: 'true',
                type: LiveMarketType.SPREAD,
                maxOdds: '0.25',
                minOdds: '0.75',
            };

            const odds: { [key: string]: OddsWithLeagueInfo } = {
                'draftkings~~spread~~2.5~~over~~0': baseMockOdd,
                // Create secondary bookmaker with exact matching line (not adjusted)
                'bovada~~spread~~2.5~~over~~0': {
                    ...baseMockOdd,
                    sportsBookName: 'bovada',
                    points: 2.5,
                    price: 1.9,
                },
            };

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1002)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });

        it('Should match spread lines when secondary bookmaker has adjusted points within tolerance', () => {
            // Create spread odds with primary at 10.5 and secondary at 11.0 (within 10% tolerance)
            const baseMockOdd: OddsWithLeagueInfo = {
                id: '123',
                sportsBookName: 'draftkings',
                name: 'Test Market',
                timestamp: Date.now(),
                points: 10.5,
                isLive: true,
                marketName: 'Spread',
                playerId: '',
                selection: 'over',
                selectionLine: '0',
                typeId: '1002',
                price: 1.85,
                isMain: true,
                sportId: '4',
                enabled: 'true',
                type: LiveMarketType.SPREAD,
                maxOdds: '0.25',
                minOdds: '0.75',
            };

            const odds: { [key: string]: OddsWithLeagueInfo } = {
                'draftkings~~spread~~10.5~~over~~0': baseMockOdd,
                // Secondary bookmaker with 11.0 points (within 10% tolerance of 10.5)
                'bovada~~spread~~11~~over~~0': {
                    ...baseMockOdd,
                    sportsBookName: 'bovada',
                    points: 11.0,
                    price: 1.9,
                },
            };

            const result = checkOdds(
                odds,
                mockLeagueInfos,
                ['draftkings', 'bovada'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1002)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });

        it('Should work with only primary bookmaker (no secondary) without errors', () => {
            const singleBookmakerLeague: LeagueConfigInfo[] = [
                {
                    ...mockLeagueInfos[0],
                    secondaryBookmaker: undefined, // No secondary bookmaker
                },
            ];

            const odds = createMockOddsData(1001, 'Moneyline', 1.85);

            const result = checkOdds(
                odds,
                singleBookmakerLeague,
                ['draftkings'],
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(1001)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });
    });

    describe('Tertiary Bookmaker Tests', () => {
        const mockLeagueInfosWithTertiary: LeagueConfigInfo[] = [
            {
                sportId: '4',
                enabled: 'true',
                marketName: 'Moneyline',
                typeId: '2001',
                type: LiveMarketType.MONEYLINE,
                maxOdds: '0.25',
                minOdds: '0.75',
                primaryBookmaker: 'draftkings',
                secondaryBookmaker: 'bovada',
                tertiaryBookmaker: 'superbet',
            },
            {
                sportId: '4',
                enabled: 'true',
                marketName: 'Spread',
                typeId: '2002',
                type: LiveMarketType.SPREAD,
                maxOdds: '0.25',
                minOdds: '0.75',
                primaryBookmaker: 'draftkings',
                secondaryBookmaker: 'bovada',
                tertiaryBookmaker: 'superbet',
                percentageDiffForLines: '10',
            },
        ];

        const createMockOddsDataWithTertiary = (
            typeId: number,
            marketName: string,
            marketType: LiveMarketType,
            primaryPrice: number,
            secondaryPrice?: number,
            tertiaryPrice?: number,
            points = '0',
            selection = 'over',
            selectionLine = '0'
        ): { [key: string]: OddsWithLeagueInfo } => {
            const baseMockOdd: Partial<OddsWithLeagueInfo> = {
                id: '123',
                sportsBookName: 'draftkings',
                name: 'Test Market',
                timestamp: Date.now(),
                points: parseFloat(points),
                isLive: true,
                marketName: marketName,
                playerId: '',
                selection: selection,
                selectionLine: selectionLine,
                typeId: typeId.toString(),
                price: primaryPrice,
                isMain: true,
                sportId: '4',
                enabled: 'true',
                type: marketType,
                maxOdds: '0.25',
                minOdds: '0.75',
            };

            const odds: { [key: string]: OddsWithLeagueInfo } = {
                [`draftkings${SPLIT_DELIMITER}${marketName.toLowerCase()}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`]:
                    baseMockOdd as OddsWithLeagueInfo,
            };

            if (secondaryPrice !== undefined) {
                odds[
                    `bovada${SPLIT_DELIMITER}${marketName.toLowerCase()}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`
                ] = { ...baseMockOdd, sportsBookName: 'bovada', price: secondaryPrice } as OddsWithLeagueInfo;
            }

            if (tertiaryPrice !== undefined) {
                odds[
                    `superbet${SPLIT_DELIMITER}${marketName.toLowerCase()}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`
                ] = { ...baseMockOdd, sportsBookName: 'superbet', price: tertiaryPrice } as OddsWithLeagueInfo;
            }

            return odds;
        };

        const oddsProvidersWithTertiary = ['draftkings', 'bovada', 'superbet'];

        it('Should include odds when primary passes checks against both secondary and tertiary bookmakers', () => {
            const odds = createMockOddsDataWithTertiary(2001, 'Moneyline', LiveMarketType.MONEYLINE, 1.85, 1.9, 1.88);

            const result = checkOdds(
                odds,
                mockLeagueInfosWithTertiary,
                oddsProvidersWithTertiary,
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(2001)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });

        it('Should add DIFF_BETWEEN_BOOKMAKERS_MESSAGE error when tertiary odds difference exceeds anchor threshold', () => {
            // Secondary is within threshold, tertiary is not
            const odds = createMockOddsDataWithTertiary(2001, 'Moneyline', LiveMarketType.MONEYLINE, 5.0, 4.9, 1.5);

            const result = checkOdds(
                odds,
                mockLeagueInfosWithTertiary,
                oddsProvidersWithTertiary,
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(2001)).toBe(true);
            expect(result.errorsMap.get(2001)).toBe(DIFF_BETWEEN_BOOKMAKERS_MESSAGE);
            expect(result.odds.length).toBe(0);
        });

        it('Should add NO_MATCHING_BOOKMAKERS_MESSAGE error when tertiary bookmaker line is missing for non-spread/total markets', () => {
            // Only primary and secondary have odds, tertiary is configured but has no line
            const odds = createMockOddsDataWithTertiary(2001, 'Moneyline', LiveMarketType.MONEYLINE, 1.85, 1.9);

            const result = checkOdds(
                odds,
                mockLeagueInfosWithTertiary,
                oddsProvidersWithTertiary,
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(2001)).toBe(true);
            expect(result.errorsMap.get(2001)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE);
            expect(result.odds.length).toBe(0);
        });

        it('Should match spread lines when tertiary bookmaker has adjusted points within tolerance', () => {
            const odds = createMockOddsDataWithTertiary(
                2002,
                'Spread',
                LiveMarketType.SPREAD,
                1.85,
                1.9,
                undefined,
                '10.5'
            );
            // Tertiary bookmaker with 11.0 points (within 10% tolerance of 10.5)
            odds[`superbet${SPLIT_DELIMITER}spread${SPLIT_DELIMITER}11${SPLIT_DELIMITER}over${SPLIT_DELIMITER}0`] = {
                ...odds[
                    `draftkings${SPLIT_DELIMITER}spread${SPLIT_DELIMITER}10.5${SPLIT_DELIMITER}over${SPLIT_DELIMITER}0`
                ],
                sportsBookName: 'superbet',
                points: 11.0,
                price: 1.88,
            };

            const result = checkOdds(
                odds,
                mockLeagueInfosWithTertiary,
                oddsProvidersWithTertiary,
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(2002)).toBe(false);
            expect(result.odds.length).toBe(1);
            expect(result.odds[0].price).toBe(1.85);
        });

        it('Should add NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES error when tertiary has no line within tolerance for spread markets', () => {
            // Primary and secondary have matching lines, tertiary has no line at all
            const odds = createMockOddsDataWithTertiary(
                2002,
                'Spread',
                LiveMarketType.SPREAD,
                1.85,
                1.9,
                undefined,
                '10.5'
            );

            const result = checkOdds(
                odds,
                mockLeagueInfosWithTertiary,
                oddsProvidersWithTertiary,
                lastPolledData,
                MAX_ALLOWED_PROVIDER_DATA_STALE_DELAY_TEST,
                ODDS_THRESHOLD_ANCHORS,
                MAX_PERCENTAGE_DIFF_FOR_PP_LINES_MOCK
            );

            expect(result.errorsMap.has(2002)).toBe(true);
            expect(result.errorsMap.get(2002)).toBe(NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES);
            expect(result.odds.length).toBe(0);
        });

        it('Should include tertiary bookmaker defined per market in bookmakers list for league', () => {
            const bookmakers = getBookmakersForLeague('4', mockLeagueInfosWithTertiary, [], ['draftkings']);

            expect(bookmakers).toEqual(['draftkings', 'bovada', 'superbet']);
        });
    });

    describe('getBookmakersForTypeId', () => {
        const leagueInfoWithAllBookmakers: LeagueConfigInfo = {
            sportId: '4',
            enabled: 'true',
            marketName: 'Moneyline',
            typeId: '3001',
            type: LiveMarketType.MONEYLINE,
            maxOdds: '0.25',
            minOdds: '0.75',
            primaryBookmaker: 'DraftKings',
            secondaryBookmaker: 'Bovada',
            tertiaryBookmaker: 'Superbet',
        };

        it('Should return all bookmakers from league config lowercased', () => {
            const bookmakers = getBookmakersForTypeId(['pinnacle'], [leagueInfoWithAllBookmakers], 3001);

            expect(bookmakers).toEqual([
                { name: 'draftkings', vendor: 'opticodds' },
                { name: 'bovada', vendor: 'opticodds' },
                { name: 'superbet', vendor: 'opticodds' },
            ]);
        });

        it('Should ignore tertiary bookmaker when secondary is not defined', () => {
            const leagueInfo = {
                ...leagueInfoWithAllBookmakers,
                secondaryBookmaker: undefined,
            };

            const bookmakers = getBookmakersForTypeId(['pinnacle'], [leagueInfo], 3001);

            expect(bookmakers).toEqual([{ name: 'draftkings', vendor: 'opticodds' }]);
        });

        it('Should fall back to all default providers when league config has no primary bookmaker', () => {
            const leagueInfo = {
                ...leagueInfoWithAllBookmakers,
                primaryBookmaker: undefined,
                secondaryBookmaker: undefined,
                tertiaryBookmaker: undefined,
            };

            const bookmakers = getBookmakersForTypeId(
                ['DraftKings', 'Bovada', 'Superbet', 'Pinnacle'],
                [leagueInfo],
                3001
            );

            expect(bookmakers).toEqual([
                { name: 'draftkings', vendor: 'opticodds' },
                { name: 'bovada', vendor: 'opticodds' },
                { name: 'superbet', vendor: 'opticodds' },
                { name: 'pinnacle', vendor: 'opticodds' },
            ]);
        });

        it('Should fall back to default providers when no league config matches typeId', () => {
            const bookmakers = getBookmakersForTypeId(['pinnacle', 'bet365'], [leagueInfoWithAllBookmakers], 9999);

            expect(bookmakers).toEqual([
                { name: 'pinnacle', vendor: 'opticodds' },
                { name: 'bet365', vendor: 'opticodds' },
            ]);
        });

        it('Should parse the "oddspapi" vendor suffix off a bookmaker cell', () => {
            const leagueInfo = {
                ...leagueInfoWithAllBookmakers,
                primaryBookmaker: 'DraftKings oddspapi',
                secondaryBookmaker: undefined,
                tertiaryBookmaker: undefined,
            };

            const bookmakers = getBookmakersForTypeId(['pinnacle'], [leagueInfo], 3001);

            expect(bookmakers).toEqual([{ name: 'draftkings', vendor: 'oddspapi' }]);
        });
    });
});
