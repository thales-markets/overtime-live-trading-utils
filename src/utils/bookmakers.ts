import { SPLIT_DELIMITER } from '../constants/common';
import {
    DIFF_BETWEEN_BOOKMAKERS_MESSAGE,
    LAST_POLLED_TOO_OLD,
    NO_MATCHING_BOOKMAKERS_MESSAGE,
    NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES,
    ZERO_ODDS_MESSAGE,
    ZERO_ODDS_MESSAGE_SINGLE_BOOKMAKER,
} from '../constants/errors';
import {
    DEFAULT_BOOKMAKER_VENDOR,
    ODDS_PAPI_BOOKMAKER_SUFFIX,
    VENDOR_ODDS_PAPI,
    VENDOR_OPTIC_ODDS,
} from '../constants/oddsVendors';
import { LiveMarketType } from '../enums/sports';
import { BookmakersConfig, BookmakerWithVendor, LastPolledCheckConfig } from '../types/bookmakers';
import { Anchor, OddsWithLeagueInfo } from '../types/odds';
import { LastPolledArray, LeagueConfigInfo } from '../types/sports';
import { getLeagueInfo, getLeagueInfoByMarketName } from './sports';

export const parseBookmakerCell = (rawValue: string): BookmakerWithVendor => {
    const trimmed = (rawValue || '').trim();
    if (!trimmed) {
        return { name: '', vendor: '' };
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length > 1 && parts[parts.length - 1].toLowerCase() === ODDS_PAPI_BOOKMAKER_SUFFIX) {
        return { name: parts.slice(0, -1).join(' ').toLowerCase(), vendor: VENDOR_ODDS_PAPI };
    }
    return { name: trimmed.toLowerCase(), vendor: VENDOR_OPTIC_ODDS };
};

// Identity of a bookmaker inside an odds key: the plain lowercase name for the default vendor (OpticOdds - keys
// stay exactly as they always were) and "<name> oddspapi" for OddsPapi, the same convention as the CSV cells.
// Lets the same bookmaker from two vendors coexist (and be compared) within one market instead of colliding.
export const getBookmakerOddsId = (name: string, vendor?: string): string => {
    const lowerName = name.toLowerCase();
    return (vendor || DEFAULT_BOOKMAKER_VENDOR) === VENDOR_ODDS_PAPI
        ? `${lowerName} ${ODDS_PAPI_BOOKMAKER_SUFFIX}`
        : lowerName;
};

export const getBookmakersArray = (
    bookmakersData: BookmakersConfig[],
    sportId: any,
    backupLiveOddsProviders: string[]
) => {
    const sportBookmakersData = bookmakersData.find((data) => Number(data.sportId) === Number(sportId));
    if (sportBookmakersData) {
        if (sportBookmakersData.primaryBookmaker == '') {
            return backupLiveOddsProviders.map((bookmaker) => bookmaker.toLowerCase());
        }
        const bookmakersArray: string[] = [];

        sportBookmakersData.primaryBookmaker
            ? bookmakersArray.push(sportBookmakersData.primaryBookmaker.toLowerCase())
            : '';
        sportBookmakersData.secondaryBookmaker
            ? bookmakersArray.push(sportBookmakersData.secondaryBookmaker.toLowerCase())
            : '';
        sportBookmakersData.tertiaryBookmaker
            ? bookmakersArray.push(sportBookmakersData.tertiaryBookmaker.toLowerCase())
            : '';

        return bookmakersArray;
    }
    return backupLiveOddsProviders;
};

export const getBookmakersFromLeagueConfig = (sportId: string | number, leagueInfoArray: LeagueConfigInfo[]) => {
    const leagueInfoArrayFiltered: string[] = getLeagueInfo(Number(sportId), leagueInfoArray)
        .filter((leagueInfo) => leagueInfo.enabled === 'true')
        .flatMap((item) => [
            item.primaryBookmaker?.toLowerCase(),
            item.secondaryBookmaker?.toLowerCase(),
            item.tertiaryBookmaker?.toLowerCase(),
        ])
        .filter((item): item is string => !!item && item.length > 0);

    return [...new Set(leagueInfoArrayFiltered)];
};

export const getBookmakersForLeague = (
    sportId: string | number,
    configPerMarket: LeagueConfigInfo[],
    configPerLeague: BookmakersConfig[],
    defaultBookmakers: string[],
    maxNumOfBookmakers = 20
) => {
    // bookmakers defined per market for league
    const bookmakersPerMarket = getBookmakersFromLeagueConfig(sportId, configPerMarket);
    // bookmakers defined generally per league
    const bookmakersPerLeague = getBookmakersArray(configPerLeague, sportId, defaultBookmakers);
    // all unique bookmakers defined from both configs
    const uniqueBookmakers = [...new Set([...bookmakersPerMarket, ...bookmakersPerLeague])];

    const bookmakers = uniqueBookmakers.filter((s) => s.length).slice(0, maxNumOfBookmakers);

    return bookmakers;
};

export const checkOddsFromBookmakers = (
    oddsMap: Map<string, any>,
    arrayOfBookmakers: string[],
    isTwoPositionalSport: boolean,
    anchors: Anchor[]
) => {
    // Main bookmaker odds
    const firstBookmakerOdds = oddsMap.get(arrayOfBookmakers[0].toLowerCase());

    if (!firstBookmakerOdds) {
        // If no matching bookmakers are found, return zero odds
        return {
            homeOdds: 0,
            awayOdds: 0,
            drawOdds: 0,
            errorMessage: NO_MATCHING_BOOKMAKERS_MESSAGE,
        };
    }

    const homeOdd = firstBookmakerOdds.homeOdds;
    const awayOdd = firstBookmakerOdds.awayOdds;
    const drawOdd = isTwoPositionalSport ? 0 : firstBookmakerOdds.drawOdds;

    // Check if any bookmaker has odds of 0 or 0.0001
    const hasZeroOrOne = arrayOfBookmakers.some((bookmakerId) => {
        const line = oddsMap.get(bookmakerId);
        if (line) {
            return (
                line.homeOdds === 0 ||
                line.awayOdds === 0 ||
                (!isTwoPositionalSport && line.drawOdds === 0) ||
                line.homeOdds === 1 ||
                line.awayOdds === 1 ||
                (!isTwoPositionalSport && line.drawOdds === 1)
            );
        }
        return false; // fix for es-lint
    });

    if (hasZeroOrOne) {
        // If any bookmaker has zero odds, return zero odds
        return {
            homeOdds: 0,
            awayOdds: 0,
            drawOdds: 0,
            errorMessage: arrayOfBookmakers.length === 1 ? ZERO_ODDS_MESSAGE_SINGLE_BOOKMAKER : ZERO_ODDS_MESSAGE,
            // TODO: Return sportsbook name with zero odds
        };
    }

    if (arrayOfBookmakers.length == 1) {
        return {
            homeOdds: homeOdd,
            awayOdds: awayOdd,
            drawOdds: isTwoPositionalSport ? 0 : drawOdd,
        };
    }

    // If none of the bookmakers have zero odds, check implied odds percentage difference
    const hasLargeImpliedPercentageDifference = arrayOfBookmakers.slice(1).some((bookmakerId) => {
        const line = oddsMap.get(bookmakerId);
        if (line) {
            const otherHomeOdd = line.homeOdds;
            const otherAwayOdd = line.awayOdds;
            const otherDrawOdd = line.drawOdds;

            if (
                shouldBlockOdds(homeOdd, otherHomeOdd, anchors) ||
                shouldBlockOdds(awayOdd, otherAwayOdd, anchors) ||
                (!isTwoPositionalSport && shouldBlockOdds(drawOdd, otherDrawOdd, anchors))
            ) {
                return true;
            }
        }
        return false;
    });

    if (hasLargeImpliedPercentageDifference) {
        return {
            homeOdds: 0,
            awayOdds: 0,
            drawOdds: 0,
            errorMessage: DIFF_BETWEEN_BOOKMAKERS_MESSAGE,
        };
    }

    return {
        homeOdds: homeOdd,
        awayOdds: awayOdd,
        drawOdds: isTwoPositionalSport ? 0 : drawOdd,
    };
};

export const checkOdds = (
    odds: { [key: string]: OddsWithLeagueInfo },
    leagueInfos: LeagueConfigInfo[],
    oddsProviders: string[],
    lastPolledData: LastPolledArray,
    maxAllowedProviderDataStaleDelay: number,
    anchors: Anchor[],
    maxPercentageDiffForLines: number,
    lastPolledCheck?: LastPolledCheckConfig
): { odds: OddsWithLeagueInfo[]; errorsMap: Map<number, string>; errorsDetailsMap: Map<number, string> } => {
    const errorMessageMap = new Map<number, string>();
    const errorDetailsMap = new Map<number, string>();

    const leagueInfoByMarketName = getLeagueInfoByMarketName(leagueInfos);
    // Both depend only on the typeId, so they are resolved once per typeId rather than per odds line
    const bookmakersByTypeId = new Map<number, { bookmakers: BookmakerWithVendor[]; invalidBookmakers: string[] }>();

    const formattedOdds = Object.entries(odds).reduce((acc: any, [key, value]: [string, OddsWithLeagueInfo]) => {
        const [sportsBookName, marketName, points, selection, selectionLine] = key.split(SPLIT_DELIMITER);
        const lowerMarketName = marketName.toLowerCase();

        const info = leagueInfoByMarketName.get(lowerMarketName);
        if (info) {
            const typeId = Number(info.typeId);
            let typeIdBookmakers = bookmakersByTypeId.get(typeId);
            if (!typeIdBookmakers) {
                const typeIdBookmakersList = getBookmakersForTypeId(oddsProviders, leagueInfos, typeId);
                typeIdBookmakers = {
                    bookmakers: typeIdBookmakersList,
                    invalidBookmakers: getLastPolledInvalidBookmakers(
                        lastPolledData,
                        maxAllowedProviderDataStaleDelay,
                        typeIdBookmakersList,
                        lastPolledCheck
                    ),
                };
                bookmakersByTypeId.set(typeId, typeIdBookmakers);
            }
            const { bookmakers, invalidBookmakers } = typeIdBookmakers;

            if (!invalidBookmakers.length) {
                const primaryBookmaker = bookmakers[0];
                const secondaryBookmaker = bookmakers[1];
                if (primaryBookmaker && !secondaryBookmaker) {
                    if (
                        sportsBookName.toLowerCase() ===
                        getBookmakerOddsId(primaryBookmaker.name, primaryBookmaker.vendor)
                    ) {
                        if (value.playerId && !value.isMain) return acc;
                        acc.push(value);
                    } else {
                        const existingErrorMessage = errorMessageMap.get(Number(value.typeId));
                        if (!existingErrorMessage) {
                            errorMessageMap.set(Number(value.typeId), NO_MATCHING_BOOKMAKERS_MESSAGE);
                        }
                    }
                } else {
                    if (
                        sportsBookName.toLowerCase() ===
                        getBookmakerOddsId(primaryBookmaker.name, primaryBookmaker.vendor)
                    ) {
                        if (value.playerId && !value.isMain) return acc; // Skip if not main for player props
                        // check primary odds against every other configured bookmaker (secondary and tertiary)
                        for (const otherBookmaker of bookmakers.slice(1)) {
                            const otherBookmakerId = getBookmakerOddsId(otherBookmaker.name, otherBookmaker.vendor);
                            const otherBookmakerObject =
                                odds[
                                    `${otherBookmakerId}${SPLIT_DELIMITER}${lowerMarketName}${SPLIT_DELIMITER}${points}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`
                                ];
                            if (otherBookmakerObject) {
                                if (shouldBlockOdds(value.price, otherBookmakerObject.price, anchors)) {
                                    // Block this odd
                                    const existingErrorMessage = errorMessageMap.get(Number(value.typeId));
                                    if (!existingErrorMessage) {
                                        errorMessageMap.set(Number(value.typeId), DIFF_BETWEEN_BOOKMAKERS_MESSAGE);
                                    }
                                    return acc;
                                }
                            } else {
                                // if the market is Total or Spread and we didnt find the correct line, try adjusting points by steps defined and search again
                                if (info.type === LiveMarketType.SPREAD || info.type === LiveMarketType.TOTAL) {
                                    const steps = getStepsForPointAdjustment(
                                        Number(points),
                                        info.percentageDiffForLines
                                            ? Number(info.percentageDiffForLines)
                                            : maxPercentageDiffForLines // use the value defined in csv if available, else use default from env variable
                                    );
                                    let adjustedLineFound = false;
                                    for (const step of steps) {
                                        const adjustedPoints = (Number(points) + step).toString();

                                        const adjustedBookmakerObject =
                                            odds[
                                                `${otherBookmakerId}${SPLIT_DELIMITER}${lowerMarketName}${SPLIT_DELIMITER}${adjustedPoints}${SPLIT_DELIMITER}${selection}${SPLIT_DELIMITER}${selectionLine}`
                                            ];

                                        if (adjustedBookmakerObject) {
                                            adjustedLineFound = true;
                                            break;
                                        }
                                    }
                                    if (!adjustedLineFound) {
                                        // If no matching alt lines found between bookmakers, return zero odds
                                        const existingErrorMessage = errorMessageMap.get(Number(value.typeId));
                                        if (!existingErrorMessage) {
                                            errorMessageMap.set(
                                                Number(value.typeId),
                                                NO_MATCHING_BOOKMAKERS_MESSAGE_ALT_LINES
                                            );
                                        }
                                        return acc;
                                    }
                                } else {
                                    const existingErrorMessage = errorMessageMap.get(Number(value.typeId));
                                    if (!existingErrorMessage) {
                                        errorMessageMap.set(Number(value.typeId), NO_MATCHING_BOOKMAKERS_MESSAGE);
                                    }
                                    return acc;
                                }
                            }
                        }

                        acc.push(value);
                    }
                }
            } else {
                const existingErrorMessage = errorMessageMap.get(Number(value.typeId));
                if (!existingErrorMessage) {
                    errorMessageMap.set(Number(value.typeId), LAST_POLLED_TOO_OLD);
                    errorDetailsMap.set(
                        Number(value.typeId),
                        `${LAST_POLLED_TOO_OLD} (${invalidBookmakers.join(',')})`
                    );
                }
            }
        }

        return acc;
    }, []);

    return { odds: formattedOdds, errorsMap: errorMessageMap, errorsDetailsMap: errorDetailsMap };
};

export const getBookmakersForTypeId = (
    defaultProviders: string[],
    leagueInfos: LeagueConfigInfo[], // LeagueConfigInfo for specific sport, not the entire list from csv
    typeId: number
): BookmakerWithVendor[] => {
    const info = leagueInfos.find((leagueInfo) => Number(leagueInfo.typeId) === typeId);

    // bookmakers in priority order: from league config when defined there, otherwise default providers
    const configuredBookmakers =
        info && info.primaryBookmaker
            ? [info.primaryBookmaker, info.secondaryBookmaker, info.tertiaryBookmaker]
            : defaultProviders;

    // take bookmakers in order until the first missing one (e.g. tertiary is ignored when no secondary is defined)
    const bookmakers: BookmakerWithVendor[] = [];
    for (const bookmaker of configuredBookmakers) {
        if (!bookmaker) break;
        bookmakers.push(parseBookmakerCell(bookmaker));
    }
    return bookmakers;
};

// Exempt bookmakers (see LastPolledCheckConfig) are dropped before the lookup, since a missing last-polled entry
// is otherwise treated as stale. bookmakers are expected in priority order (primary first), as
// getBookmakersForTypeId returns them - lastPolledCheck.primaryOnly relies on it.
export const getLastPolledInvalidBookmakers = (
    lastPolledData: LastPolledArray,
    maxAllowedProviderDataStaleDelay: number,
    bookmakers: BookmakerWithVendor[],
    lastPolledCheck: LastPolledCheckConfig = {}
): string[] => {
    if (lastPolledCheck.disabled) return [];

    const disabledVendors = (lastPolledCheck.disabledVendors || []).map((vendor) => vendor.trim().toLowerCase());
    const checkedBookmakers = (lastPolledCheck.primaryOnly ? bookmakers.slice(0, 1) : bookmakers).filter(
        ({ vendor }) => !disabledVendors.includes((vendor || DEFAULT_BOOKMAKER_VENDOR).toLowerCase())
    );

    const customDelayBookmakers = (lastPolledCheck.customDelayBookmakers || []).map((name) => name.trim().toLowerCase());
    const getMaxAllowedDelay = ({ name, vendor }: BookmakerWithVendor) =>
        lastPolledCheck.customDelay &&
        (vendor || DEFAULT_BOOKMAKER_VENDOR) === VENDOR_OPTIC_ODDS &&
        customDelayBookmakers.includes(name.toLowerCase())
            ? lastPolledCheck.customDelay
            : maxAllowedProviderDataStaleDelay;

    const now = new Date();
    const invalidBookmakers = checkedBookmakers.filter(({ name, vendor }) => {
        const lastPolledTime = lastPolledData.find(
            (entry) =>
                entry.sportsbook.toLowerCase() === name.toLowerCase() &&
                (entry.vendor ?? DEFAULT_BOOKMAKER_VENDOR) === vendor
        )?.timestamp;
        if (typeof lastPolledTime !== 'number') {
            return true;
        }
        const oddsDate = new Date(lastPolledTime * 1000);
        const timeDiff = now.getTime() - oddsDate.getTime();
        if (timeDiff > getMaxAllowedDelay({ name, vendor })) {
            return true;
        }
        return false;
    });

    return invalidBookmakers.map((b) => b.name);
};

export const calculateImpliedOddsDifference = (impliedOddsA: number, impliedOddsB: number): number => {
    const percentageDifference = (Math.abs(impliedOddsA - impliedOddsB) / impliedOddsA) * 100;
    return percentageDifference;
};

const getRequiredOtherOdds = (odds: number, anchors: Anchor[]) => {
    // If below the first anchor, extrapolate using first segment
    if (odds <= anchors[0].our) {
        const a = anchors[0];
        const b = anchors[1];
        const t = (odds - a.our) / (b.our - a.our);
        return a.otherMin + t * (b.otherMin - a.otherMin);
    }

    // If above the last anchor, extrapolate using last segment
    const last = anchors[anchors.length - 1];
    const prev = anchors[anchors.length - 2];
    if (odds >= last.our) {
        const t = (odds - prev.our) / (last.our - prev.our);
        return prev.otherMin + t * (last.otherMin - prev.otherMin);
    }

    // Otherwise, find the segment we fall into and interpolate
    for (let i = 1; i < anchors.length; i++) {
        const a = anchors[i - 1];
        const b = anchors[i];

        if (odds <= b.our) {
            const t = (odds - a.our) / (b.our - a.our);
            return a.otherMin + t * (b.otherMin - a.otherMin);
        }
    }

    // Fallback (should never hit)
    return last.otherMin;
};

const shouldBlockOdds = (ourOdds: number, otherOdds: number, anchors: Anchor[]) => {
    // basic sanity check
    if (ourOdds <= 1 || otherOdds <= 1) return true;

    // If we are equal or shorter than the other book,
    // we are not at risk.
    if (ourOdds <= otherOdds) return false;

    const requiredOther = getRequiredOtherOdds(ourOdds, anchors);

    // Block if the other book is below the required threshold
    return otherOdds < requiredOther;
};

const getStepsForPointAdjustment = (points: number, percentageDiffForPPLines: number): number[] => {
    const stepsDelta = Math.round((points * percentageDiffForPPLines) / 100);
    const steps: number[] = [];
    for (let index = 0.5; index <= stepsDelta; index += 0.5) {
        steps.push(-index, index);
    }
    return steps;
};
// Export only when running tests
export const __test__ = { getRequiredOtherOdds, shouldBlockOdds };
