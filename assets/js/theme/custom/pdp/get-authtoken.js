import $ from 'jquery';

export default function (abctoken, customerId) {
    const settings = {
      async: true,
      crossDomain: true,
      url: `https://api-b2b.bigcommerce.com/api/io/auth/storefront?jwtToken=${abctoken}`,
      method: 'GET',
      headers: {}
    };
    
    $.ajax(settings).done(function (response) {
      console.log(response);
      localStorage.setItem("bigcommerceB2BAuthToken", response.data.token);
    });
}
