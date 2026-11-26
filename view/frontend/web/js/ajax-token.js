/**
 * Mageplaza
 *
 * NOTICE OF LICENSE
 *
 * This source file is subject to the Mageplaza.com license that is
 * available through the world-wide-web at this URL:
 * https://www.mageplaza.com/LICENSE.txt
 *
 * DISCLAIMER
 *
 * Do not edit or add to this file if you wish to upgrade this extension to newer
 * version in the future.
 *
 * @category    Mageplaza
 * @package     Mageplaza_GoogleRecaptcha
 * @copyright   Copyright (c) Mageplaza (https://www.mageplaza.com/)
 * @license     https://www.mageplaza.com/LICENSE.txt
 */

(function (root, factory) {
    'use strict';

    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else {
        root.MpGoogleRecaptchaAjaxToken = factory();
    }
}(this, function () {
    'use strict';

    var FIELD = 'g-recaptcha-response';

    /**
     * @param {Object} config
     * @constructor
     */
    function AjaxToken(config) {
        var self  = this,
            track = function (event) {
                var form = event.target && event.target.closest ? event.target.closest('form') : null;

                if (form) {
                    self.lastForm = form;
                }
            };

        this.config         = config;
        this.isReady        = false;
        this.readyCallbacks = [];
        this.lastForm       = null;
        this.widget         = null;
        this.resolvers      = [];
        this.lazyWidgets    = {};

        document.addEventListener('click', track, true);
        document.addEventListener('submit', track, true);
    }

    AjaxToken.prototype.ready = function () {
        var callbacks = this.readyCallbacks;

        this.isReady        = true;
        this.readyCallbacks = [];
        callbacks.forEach(function (callback) {
            callback(true);
        });
    };

    AjaxToken.prototype.whenReady = function (callback) {
        var done = false,
            timer;

        if (this.isReady) {
            callback(true);

            return;
        }

        timer = setTimeout(function () {
            if (!done) {
                done = true;
                callback(false);
            }
        }, 10000);

        this.readyCallbacks.push(function () {
            if (!done) {
                done = true;
                clearTimeout(timer);
                callback(true);
            }
        });
    };

    AjaxToken.prototype.isProtected = function (url, method) {
        var path = String(url || '').toLowerCase();

        if (String(method || 'GET').toUpperCase() !== 'POST') {
            return false;
        }

        return this.config.paths.some(function (item) {
            return path.indexOf(item) !== -1;
        });
    };

    AjaxToken.prototype.parseJson = function (data) {
        var text = typeof data === 'string' ? data.trim() : '';

        if (text.charAt(0) !== '{') {
            return null;
        }

        try {
            return JSON.parse(text);
        } catch (e) {
            return null;
        }
    };

    AjaxToken.prototype.isPlainObject = function (data) {
        return data !== null && typeof data === 'object' && Object.getPrototypeOf(data) === Object.prototype;
    };

    AjaxToken.prototype.hasToken = function (data) {
        var json = this.parseJson(data);

        if (json) {
            return !!json[FIELD];
        }
        if (typeof data === 'string') {
            return new RegExp('(^|&)' + FIELD + '=[^&]+').test(data);
        }
        if (data instanceof FormData || data instanceof URLSearchParams) {
            return !!data.get(FIELD);
        }
        if (this.isPlainObject(data)) {
            return !!data[FIELD];
        }

        return false;
    };

    AjaxToken.prototype.addToken = function (data, token) {
        var json = this.parseJson(data);

        if (!token) {
            return data;
        }
        if (json) {
            json[FIELD] = token;

            return JSON.stringify(json);
        }
        if (typeof data === 'string') {
            return data + (data ? '&' : '') + FIELD + '=' + encodeURIComponent(token);
        }
        if (data instanceof FormData || data instanceof URLSearchParams) {
            data.set(FIELD, token);

            return data;
        }
        if (this.isPlainObject(data)) {
            data[FIELD] = token;

            return data;
        }
        if (!data) {
            return FIELD + '=' + encodeURIComponent(token);
        }

        return data;
    };

    AjaxToken.prototype.getToken = function (form, callback) {
        var self = this;

        this.whenReady(function (ready) {
            var container;

            if (!ready || !window.grecaptcha) {
                callback('');

                return;
            }
            if (self.config.type === 'visible') {
                callback(self.getVisibleToken(form));

                return;
            }
            if (self.widget === null) {
                container    = document.createElement('div');
                container.id = 'mp_recaptcha_ajax';
                document.body.appendChild(container);
                self.widget = window.grecaptcha.render(container.id, {
                    sitekey: self.config.key,
                    size: 'invisible',
                    badge: self.config.position,
                    theme: self.config.theme,
                    callback: function (token) {
                        var resolve = self.resolvers.shift();

                        if (resolve) {
                            resolve(token);
                        }
                        if (self.resolvers.length) {
                            window.grecaptcha.reset(self.widget);
                            window.grecaptcha.execute(self.widget);
                        }
                    }
                });
            }
            self.resolvers.push(callback);
            window.grecaptcha.reset(self.widget);
            window.grecaptcha.execute(self.widget);
        });
    };

    AjaxToken.prototype.getVisibleToken = function (form) {
        var fields = (form || document).querySelectorAll('textarea[name="' + FIELD + '"]'),
            i;

        for (i = 0; i < fields.length; i++) {
            if (fields[i].value) {
                return fields[i].value;
            }
        }
        if (form && !fields.length) {
            this.renderVisible(form);
        }

        return '';
    };

    AjaxToken.prototype.renderVisible = function (form) {
        var container = document.createElement('div'),
            toolbar   = form.querySelector('.actions-toolbar');

        container.id        = 'mp_recaptcha_lazy_' + Object.keys(this.lazyWidgets).length;
        container.className = 'g-recaptcha';
        if (toolbar) {
            toolbar.parentNode.insertBefore(container, toolbar);
        } else {
            form.appendChild(container);
        }
        this.lazyWidgets[container.id] = window.grecaptcha.render(container.id, {
            sitekey: this.config.key,
            size: this.config.size || 'normal',
            theme: this.config.theme,
            callback: function () {
                Array.prototype.forEach.call(form.querySelectorAll('input[type=password]'), function (input) {
                    if (input.value) {
                        input.dispatchEvent(new Event('change', {bubbles: true}));
                    }
                });
            }
        });
    };

    AjaxToken.prototype.afterRequest = function (form) {
        var self = this;

        if (this.config.type !== 'visible' || !form || !window.grecaptcha) {
            return;
        }

        Array.prototype.forEach.call(form.querySelectorAll('.g-recaptcha[id]'), function (element) {
            var id = Object.prototype.hasOwnProperty.call(self.lazyWidgets, element.id)
                ? self.lazyWidgets[element.id]
                : self.config.widgetIdOf(element.id);

            if (id !== null) {
                window.grecaptcha.reset(id);
            }
        });
    };

    AjaxToken.prototype.wrapJquery = function ($) {
        var self = this,
            ajax = $.ajax;

        $.ajax = function (url, options) {
            var settings = typeof url === 'object' ? url : $.extend({}, options, {url: url}),
                form     = self.lastForm,
                result;

            if (!self.isProtected(settings.url, settings.type || settings.method)) {
                return ajax.apply($, arguments);
            }
            if (self.hasToken(settings.data)) {
                return ajax.apply($, arguments).always(function () {
                    self.afterRequest(form);
                });
            }

            result = $.Deferred();
            self.getToken(form, function (token) {
                settings.data = self.addToken(settings.data, token);
                ajax.call($, settings)
                    .done(result.resolve)
                    .fail(result.reject)
                    .always(function () {
                        self.afterRequest(form);
                    });
            });

            return result.promise();
        };
    };

    AjaxToken.prototype.wrapFetch = function () {
        var self          = this,
            originalFetch = window.fetch;

        window.fetch = function (resource, init) {
            var options = init || {},
                form    = self.lastForm;

            if ((typeof resource !== 'string' && !(resource instanceof URL))
                || !self.isProtected(String(resource), options.method)
            ) {
                return originalFetch.apply(window, arguments);
            }
            if (self.hasToken(options.body)) {
                return originalFetch.apply(window, arguments).finally(function () {
                    self.afterRequest(form);
                });
            }

            return new Promise(function (resolve) {
                self.getToken(form, function (token) {
                    resolve(Object.assign({}, options, {body: self.addToken(options.body, token)}));
                });
            }).then(function (finalOptions) {
                return originalFetch.call(window, resource, finalOptions);
            }).finally(function () {
                self.afterRequest(form);
            });
        };
    };

    return AjaxToken;
}));
