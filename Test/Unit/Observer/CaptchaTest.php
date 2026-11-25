<?php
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

declare(strict_types=1);

namespace Mageplaza\GoogleRecaptcha\Test\Unit\Observer;

use Magento\Framework\App\Action\Action;
use Magento\Framework\App\ActionFlag;
use Magento\Framework\App\Request\Http;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Framework\App\Response\RedirectInterface;
use Magento\Framework\Event\Observer;
use Magento\Framework\Message\ManagerInterface;
use Mageplaza\GoogleRecaptcha\Helper\Data as HelperData;
use Mageplaza\GoogleRecaptcha\Observer\Captcha;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class CaptchaTest extends TestCase
{
    /** @var HelperData|MockObject */
    private $helperMock;

    /** @var Http|MockObject */
    private $requestMock;

    /** @var ActionFlag|MockObject */
    private $actionFlagMock;

    /** @var HttpResponse|MockObject */
    private $responseMock;

    /** @var ManagerInterface|MockObject */
    private $messageManagerMock;

    /** @var Captcha */
    private $observer;

    protected function setUp(): void
    {
        $this->helperMock         = $this->createMock(HelperData::class);
        $this->requestMock        = $this->createMock(Http::class);
        $this->actionFlagMock     = $this->createMock(ActionFlag::class);
        $this->responseMock       = $this->createMock(HttpResponse::class);
        $this->messageManagerMock = $this->createMock(ManagerInterface::class);

        $this->helperMock->method('isEnabled')->willReturn(true);
        $this->helperMock->method('isCaptchaFrontend')->willReturn(true);
        $this->helperMock->method('getRecaptchaType')->willReturn('invisible');

        $this->observer = new Captcha(
            $this->helperMock,
            $this->requestMock,
            $this->messageManagerMock,
            $this->actionFlagMock,
            $this->responseMock,
            $this->createMock(RedirectInterface::class),
            $this->createMock(RequestInterface::class)
        );
    }

    public function testProtectedPathRequiresToken()
    {
        $uris = [
            '/customer/account/loginPost/',
            '/customer/account/loginPost',
            '/CUSTOMER/Account/LOGINPOST/',
            '/customer/account/loginpost/?a=b',
        ];
        $this->helperMock->method('getFormPostPaths')->willReturn(['customer/account/loginPost/']);
        $current = '';
        $this->requestMock->method('getRequestUri')->willReturnCallback(static function () use (&$current) {
            return $current;
        });
        $this->requestMock->method('getFullActionName')->willReturn('customer_account_loginPost');
        $this->requestMock->method('getParam')->willReturn(null);
        $this->actionFlagMock->expects($this->exactly(count($uris)))
            ->method('set')
            ->with('', Action::FLAG_NO_DISPATCH, true);

        foreach ($uris as $current) {
            $this->observer->execute(new Observer());
        }
    }

    public function testUnprotectedPathIsIgnored()
    {
        $this->helperMock->method('getFormPostPaths')->willReturn(['customer/account/loginPost/']);
        $this->requestMock->method('getRequestUri')->willReturn('/catalog/product/view/id/1');
        $this->requestMock->method('getFullActionName')->willReturn('catalog_product_view');
        $this->requestMock->method('getParam')->willReturn(null);
        $this->actionFlagMock->expects($this->never())->method('set');

        $this->observer->execute(new Observer());
    }
}
