const CSS_COLOR_PATTERN = /^(?:#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:\d+(?:\.\d+)?|\.\d+))?\s*\))$/i;
const BACKGROUND_IMAGE_PATTERN = /^\/static\/images\/[a-z\d._-]+\.png$/i;
const ARTICLE_MARGIN_PATTERN = /^\d+(?:\.\d+)?px$/;
const BACKGROUND_POSITIONS = new Set(['center', 'top']);

const getColor = (theme, property) => {
  const value = theme[property];

  if (typeof value !== 'string' || !CSS_COLOR_PATTERN.test(value)) {
    throw new TypeError(`Invalid ${property} in campaign theme.`);
  }

  return value;
};

const getRgbChannels = (color) => {
  if (color.startsWith('#')) {
    let hex = color.slice(1);

    if (hex.length === 4 || hex.length === 8) {
      hex = hex.slice(0, -1 * (hex.length === 4 ? 1 : 2));
    }

    if (hex.length === 3) {
      hex = [...hex].map((channel) => `${channel}${channel}`).join('');
    }

    if (hex.length === 6) {
      return hex.match(/.{2}/g).map((channel) => parseInt(channel, 16));
    }
  }

  const rgbMatch = color.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:\d+(?:\.\d+)?|\.\d+))?\s*\)$/i);

  if (rgbMatch) {
    return rgbMatch.slice(1, 4).map(Number);
  }

  throw new TypeError('Unable to determine text contrast for campaign theme.');
};

const getContrastingTextVariable = (backgroundColor) => {
  const [red, green, blue] = getRgbChannels(backgroundColor);
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000;

  return brightness > 150 ? 'var(--text-dark)' : 'var(--text-light)';
};

const getBackgroundImage = (theme) => {
  const value = theme.backgroundImage;

  if (typeof value !== 'string' || !BACKGROUND_IMAGE_PATTERN.test(value)) {
    throw new TypeError('Invalid backgroundImage in campaign theme.');
  }

  return value;
};

const getBackgroundPosition = (theme) => {
  const value = theme.backgroundPosition === undefined ? 'center' : theme.backgroundPosition;

  if (!BACKGROUND_POSITIONS.has(value)) {
    throw new TypeError('Invalid backgroundPosition in campaign theme.');
  }

  return value;
};

const createCampaignThemeCss = (theme) => {
  const articleMarginBottom = theme.articleMarginBottom;

  if (articleMarginBottom !== undefined
    && (typeof articleMarginBottom !== 'string' || !ARTICLE_MARGIN_PATTERN.test(articleMarginBottom))) {
    throw new TypeError('Invalid articleMarginBottom in campaign theme.');
  }

  const mainColor = getColor(theme, 'mainColor');
  const hoverColor = getColor(theme, 'hoverColor');
  const darkColor = getColor(theme, 'darkColor');
  const lightColor = getColor(theme, 'lightColor');

  const rules = [
    `.campaign-surface {
      background-color: ${mainColor};
      color: ${getContrastingTextVariable(mainColor)};
    }`,
    `.campaign-icon {
      background-image: url("${getBackgroundImage(theme)}");
      background-position: ${getBackgroundPosition(theme)};
    }`,
    `.campaign-title {
      background-color: ${mainColor};
      color: ${getContrastingTextVariable(mainColor)};
    }`,
    `.campaign-article {
      border-color: ${mainColor};${articleMarginBottom ? `
      margin-bottom: ${articleMarginBottom};` : ''}
    }`,
    `.campaign-button:hover {
      border-color: ${hoverColor};
    }`,
    `.campaign-dark-button {
      background-color: ${darkColor};
      color: var(--text-light);
    }`,
    `.campaign-dark-button:hover {
      border-color: ${lightColor};
    }`,
  ];

  return `${rules.join('\n\n')}\n`;
};

const createCampaignCardsCss = (campaigns) => campaigns.map((campaign, index) => (
  `.campaign-card-${index} {
    background-image: url("${getBackgroundImage(campaign)}");
    background-position: ${getBackgroundPosition(campaign)};
  }`
)).join('\n\n') + '\n';

module.exports = { createCampaignThemeCss, createCampaignCardsCss };
