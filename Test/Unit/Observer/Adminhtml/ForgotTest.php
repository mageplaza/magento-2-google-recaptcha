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

namespace Mageplaza\GoogleRecaptcha\Test\Unit\Observer\Adminhtml;

use Magento\Framework\App\Action\Action;
use Magento\Framework\App\ActionFlag;
use Magento\Framework\App\Request\Http;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Framework\Event\Observer;
use Magento\Framework\Message\ManagerInterface;
use Magento\Framework\UrlInterface;
use Mageplaza\GoogleRecaptcha\Helper\Data as HelperData;
use Mageplaza\GoogleRecaptcha\Observer\Adminhtml\Forgot;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class ForgotTest extends TestCase
{
    /** @var HelperData|MockObject */
    private $helperMock;

    /** @var Http|MockObject */
    private $requestMock;

    /** @var ActionFlag|MockObject */
    private $actionFlagMock;

    /** @var Forgot */
    private $observer;

    protected function setUp(): void
    {
        $this->helperMock     = $this->createMock(HelperData::class);
        $this->requestMock    = $this->createMock(Http::class);
        $this->actionFlagMock = $this->createMock(ActionFlag::class);

        $this->helperMock->method('isCaptchaBackend')->willReturn(true);
        $this->helperMock->method('getFormsBackend')->willReturn(['backend_forgotpassword']);
        $this->helperMock->method('getVisibleKey')->willReturn('key');
        $this->helperMock->method('getVisibleSecretKey')->willReturn('secret');

        $this->observer = new Forgot(
            $this->helperMock,
            $this->requestMock,
            $this->createMock(ManagerInterface::class),
            $this->createMock(HttpResponse::class),
            $this->actionFlagMock,
            $this->createMock(UrlInterface::class)
        );
    }

    public function testPostWithoutTokenIsBlocked()
    {
        $this->requestMock->method('isPost')->willReturn(true);
        $this->requestMock->method('getParam')->willReturn(null);
        $this->helperMock->method('verifyResponse')->willReturn(['success' => false, 'message' => 'missing']);
        $this->actionFlagMock->expects($this->once())->method('set')->with('', Action::FLAG_NO_DISPATCH, true);

        $this->observer->execute(new Observer());
    }

    public function testPostWithValidTokenPasses()
    {
        $this->requestMock->method('isPost')->willReturn(true);
        $this->helperMock->method('verifyResponse')->willReturn(['success' => true]);
        $this->actionFlagMock->expects($this->never())->method('set');

        $this->observer->execute(new Observer());
    }

    public function testGetRequestIsIgnored()
    {
        $this->requestMock->method('isPost')->willReturn(false);
        $this->helperMock->expects($this->never())->method('verifyResponse');

        $this->observer->execute(new Observer());
    }
}
